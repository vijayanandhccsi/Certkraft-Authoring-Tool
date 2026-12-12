import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createDefaultBlock,
  duplicateContentBlock,
  lessonContentSchema,
  type BlockType,
  type ContentBlock,
  type LessonContent,
  type MediaKindType,
} from "@certkraft/blocks";
import type { SaveStatus } from "../components/EditorRibbon";
import type { InspectorTab } from "../components/LessonPropertiesPanel";
import {
  isLessonDetailResponse,
  isSlidesLessonContent,
  type CourseLessonSummary,
} from "../lib/course-format";
import type { MediaItem } from "../lib/media-api";
import { useUndoRedo } from "./useUndoRedo";

interface UseLessonContentOptions {
  courseId: string;
  hasCourse: boolean;
  selectedLesson: CourseLessonSummary | null;
  isModalOpen: boolean;
  setSaveStatus: (status: SaveStatus) => void;
  showToast: (message: string) => void;
  clearScheduled: (key: string) => void;
  scheduleDebounced: (key: string, delayMs: number, task: () => Promise<void>) => void;
  setPendingRetry: (retryFn: (() => Promise<void>) | null) => void;
}

export function useLessonContent({
  courseId,
  hasCourse,
  selectedLesson,
  isModalOpen,
  setSaveStatus,
  showToast,
  clearScheduled,
  scheduleDebounced,
  setPendingRetry,
}: UseLessonContentOptions) {
  const [lessonContents, setLessonContents] = useState<Record<string, LessonContent>>({});
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("navigation");
  const [pickerTargetIndex, setPickerTargetIndex] = useState<number | null>(null);
  const [blockIdToDelete, setBlockIdToDelete] = useState<string | null>(null);
  const [mediaPickerRequest, setMediaPickerRequest] = useState<{
    kind: MediaKindType;
    onPicked: (item: MediaItem) => void;
  } | null>(null);

  const savedContentsRef = useRef<Record<string, LessonContent>>({});
  const loadedLessonIdsRef = useRef<Set<string>>(new Set());

  const selectedLessonId = selectedLesson?.id ?? null;
  const selectedLessonTitle = selectedLesson?.title ?? "";

  useEffect(() => {
    if (!hasCourse || !selectedLessonId || selectedLesson?.type !== "content") {
      return;
    }
    if (loadedLessonIdsRef.current.has(selectedLessonId)) {
      return;
    }

    const controller = new AbortController();
    const targetLessonId = selectedLessonId;

    async function loadLessonDetail() {
      try {
        const response = await fetch(
          `/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(targetLessonId)}`,
          {
            credentials: "include",
            signal: controller.signal,
          },
        );
        if (!response.ok || controller.signal.aborted) {
          return;
        }
        const data: unknown = await response.json();
        if (controller.signal.aborted || !isLessonDetailResponse(data)) {
          return;
        }
        const loadedContent = data.lesson.content;
        if (isSlidesLessonContent(loadedContent)) {
          return;
        }
        loadedLessonIdsRef.current.add(targetLessonId);
        savedContentsRef.current[targetLessonId] = loadedContent;
        setLessonContents((prev) => ({
          ...prev,
          [targetLessonId]: loadedContent,
        }));
      } catch {
        // Leave default empty blocks editable if initial detail load aborts
      }
    }

    void loadLessonDetail();
    return () => {
      controller.abort();
    };
  }, [courseId, hasCourse, selectedLesson?.type, selectedLessonId]);

  const initEmptyLessonContent = useCallback((lesson: CourseLessonSummary) => {
    const emptyContent: LessonContent = { title: lesson.title, blocks: [] };
    loadedLessonIdsRef.current.add(lesson.id);
    savedContentsRef.current[lesson.id] = emptyContent;
    setLessonContents((prev) => ({
      ...prev,
      [lesson.id]: emptyContent,
    }));
  }, []);

  const activeContent = useMemo<LessonContent | null>(() => {
    if (!selectedLesson) {
      return null;
    }
    return (
      lessonContents[selectedLesson.id] ?? {
        title: selectedLesson.title,
        blocks: [],
      }
    );
  }, [lessonContents, selectedLesson]);

  const activeBlocks = useMemo(() => activeContent?.blocks ?? [], [activeContent]);

  const selectedBlock = useMemo(() => {
    if (!selectedBlockId) {
      return null;
    }
    return activeBlocks.find((item) => item.id === selectedBlockId) ?? null;
  }, [activeBlocks, selectedBlockId]);

  const blockToDelete = useMemo(() => {
    if (!blockIdToDelete) {
      return null;
    }
    return activeBlocks.find((item) => item.id === blockIdToDelete) ?? null;
  }, [activeBlocks, blockIdToDelete]);

  const commitLessonContent = useCallback(
    async (targetLessonId: string, nextContent: LessonContent) => {
      const execute = async () => {
        setSaveStatus("saving");
        try {
          const response = await fetch(
            `/api/lessons/${encodeURIComponent(targetLessonId)}/content`,
            {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
              },
              credentials: "include",
              body: JSON.stringify({ content: nextContent }),
            },
          );

          if (!response.ok) {
            throw new Error("Save failed");
          }

          const data: unknown = await response.json();
          const savedContent =
            isLessonDetailResponse(data) && !isSlidesLessonContent(data.lesson.content)
              ? data.lesson.content
              : nextContent;
          savedContentsRef.current[targetLessonId] = savedContent;
          setLessonContents((prev) => ({
            ...prev,
            [targetLessonId]: savedContent,
          }));
          setPendingRetry(null);
          setSaveStatus("saved");
        } catch {
          const fallback = savedContentsRef.current[targetLessonId] ?? {
            title: nextContent.title,
            blocks: [],
          };
          setLessonContents((prev) => ({
            ...prev,
            [targetLessonId]: fallback,
          }));
          setSaveStatus("error");
          showToast("Couldn't save blocks. Rolled back to last saved version.");
          setPendingRetry(async () => {
            setLessonContents((prev) => ({
              ...prev,
              [targetLessonId]: nextContent,
            }));
            await execute();
          });
        }
      };

      await execute();
    },
    [setPendingRetry, setSaveStatus, showToast],
  );

  const scheduleContentSave = useCallback(
    (targetLessonId: string, nextContent: LessonContent) => {
      clearScheduled("lesson-content");
      if (!lessonContentSchema.safeParse(nextContent).success) {
        return;
      }
      scheduleDebounced("lesson-content", 800, () =>
        commitLessonContent(targetLessonId, nextContent),
      );
    },
    [clearScheduled, commitLessonContent, scheduleDebounced],
  );

  const applySavedBlocksState = useCallback(
    (targetLessonId: string, targetTitle: string, nextBlocks: ContentBlock[]) => {
      const nextContent: LessonContent = {
        title: targetTitle.trim().length > 0 ? targetTitle.trim() : "Untitled lesson",
        blocks: nextBlocks,
      };
      setLessonContents((prev) => ({
        ...prev,
        [targetLessonId]: nextContent,
      }));
      scheduleContentSave(targetLessonId, nextContent);
    },
    [scheduleContentSave],
  );

  const { record: recordHistory } = useUndoRedo<ContentBlock[]>({
    activeKey: selectedLesson?.type === "content" ? selectedLessonId : null,
    currentValue: activeBlocks,
    isModalOpen: isModalOpen || blockIdToDelete !== null || mediaPickerRequest !== null,
    onApply: (nextBlocks) => {
      if (selectedLessonId) {
        applySavedBlocksState(selectedLessonId, selectedLessonTitle, nextBlocks);
      }
    },
  });

  const applyBlocksChange = useCallback(
    (targetLessonId: string, targetTitle: string, nextBlocks: ContentBlock[]) => {
      const previousBlocks = lessonContents[targetLessonId]?.blocks ?? [];
      recordHistory(targetLessonId, previousBlocks);
      applySavedBlocksState(targetLessonId, targetTitle, nextBlocks);
    },
    [applySavedBlocksState, lessonContents, recordHistory],
  );

  const insertBlockAt = useCallback(
    (newBlock: ContentBlock, insertIndex?: number) => {
      if (!selectedLessonId) {
        return;
      }
      const targetIndex =
        insertIndex !== undefined
          ? Math.max(0, Math.min(insertIndex, activeBlocks.length))
          : activeBlocks.length;
      const nextBlocks = [
        ...activeBlocks.slice(0, targetIndex),
        newBlock,
        ...activeBlocks.slice(targetIndex),
      ];

      applyBlocksChange(selectedLessonId, selectedLessonTitle, nextBlocks);
      setSelectedBlockId(newBlock.id);
      setInspectorTab("block");
      setPickerTargetIndex(null);
    },
    [activeBlocks, applyBlocksChange, selectedLessonId, selectedLessonTitle],
  );

  const handleInsertBlock = useCallback(
    (type: BlockType, insertIndex?: number) => {
      if (!selectedLessonId) {
        return;
      }
      if (type === "image" || type === "video" || type === "audio") {
        setPickerTargetIndex(null);
        setMediaPickerRequest({
          kind: type,
          onPicked: (picked) => {
            const base = createDefaultBlock(type);
            let blockWithMedia: ContentBlock = base;
            if (base.type === "image") {
              blockWithMedia = {
                ...base,
                mediaId: picked.id,
                alt:
                  picked.altText && picked.altText.trim().length > 0 ? picked.altText : undefined,
              };
            } else if (base.type === "video") {
              blockWithMedia = { ...base, mediaId: picked.id };
            } else if (base.type === "audio") {
              blockWithMedia = { ...base, mediaId: picked.id, title: picked.originalName };
            }
            insertBlockAt(blockWithMedia, insertIndex);
            setMediaPickerRequest(null);
          },
        });
        return;
      }
      insertBlockAt(createDefaultBlock(type), insertIndex);
    },
    [insertBlockAt, selectedLessonId],
  );

  const handleUpdateBlock = useCallback(
    (updated: ContentBlock) => {
      if (!selectedLessonId) {
        return;
      }
      const nextBlocks = activeBlocks.map((item) => (item.id === updated.id ? updated : item));
      applyBlocksChange(selectedLessonId, selectedLessonTitle, nextBlocks);
    },
    [activeBlocks, applyBlocksChange, selectedLessonId, selectedLessonTitle],
  );

  const handleMoveBlock = useCallback(
    (blockId: string, direction: "up" | "down") => {
      if (!selectedLessonId) {
        return;
      }
      const index = activeBlocks.findIndex((item) => item.id === blockId);
      const swapIndex = direction === "up" ? index - 1 : index + 1;
      if (index < 0 || swapIndex < 0 || swapIndex >= activeBlocks.length) {
        return;
      }
      const nextBlocks = [...activeBlocks];
      const current = nextBlocks[index];
      const target = nextBlocks[swapIndex];
      if (!current || !target) {
        return;
      }
      nextBlocks[index] = target;
      nextBlocks[swapIndex] = current;
      applyBlocksChange(selectedLessonId, selectedLessonTitle, nextBlocks);
    },
    [activeBlocks, applyBlocksChange, selectedLessonId, selectedLessonTitle],
  );

  const handleDuplicateBlock = useCallback(
    (blockId: string) => {
      if (!selectedLessonId) {
        return;
      }
      const index = activeBlocks.findIndex((item) => item.id === blockId);
      const source = activeBlocks[index];
      if (index < 0 || !source) {
        return;
      }
      const clone = duplicateContentBlock(source);
      const nextBlocks = [
        ...activeBlocks.slice(0, index + 1),
        clone,
        ...activeBlocks.slice(index + 1),
      ];
      applyBlocksChange(selectedLessonId, selectedLessonTitle, nextBlocks);
      setSelectedBlockId(clone.id);
      setInspectorTab("block");
    },
    [activeBlocks, applyBlocksChange, selectedLessonId, selectedLessonTitle],
  );

  const handleConfirmDeleteBlock = useCallback(() => {
    if (!selectedLessonId || !blockIdToDelete) {
      return;
    }
    const nextBlocks = activeBlocks.filter((item) => item.id !== blockIdToDelete);
    applyBlocksChange(selectedLessonId, selectedLessonTitle, nextBlocks);
    if (selectedBlockId === blockIdToDelete) {
      setSelectedBlockId(null);
      setInspectorTab("navigation");
    }
    setBlockIdToDelete(null);
  }, [
    activeBlocks,
    applyBlocksChange,
    blockIdToDelete,
    selectedBlockId,
    selectedLessonId,
    selectedLessonTitle,
  ]);

  const resetLessonSelection = useCallback(() => {
    setSelectedBlockId(null);
    setPickerTargetIndex(null);
    setInspectorTab("navigation");
  }, []);

  return {
    lessonContents,
    activeBlocks,
    selectedBlockId,
    setSelectedBlockId,
    selectedBlock,
    inspectorTab,
    setInspectorTab,
    pickerTargetIndex,
    setPickerTargetIndex,
    blockIdToDelete,
    setBlockIdToDelete,
    blockToDelete,
    mediaPickerRequest,
    setMediaPickerRequest,
    initEmptyLessonContent,
    handleInsertBlock,
    handleUpdateBlock,
    handleMoveBlock,
    handleDuplicateBlock,
    handleConfirmDeleteBlock,
    resetLessonSelection,
  };
}
