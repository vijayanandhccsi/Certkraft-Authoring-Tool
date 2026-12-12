import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createDefaultSlide,
  createDefaultSlideObject,
  createDefaultSlidesContent,
  duplicateSlide,
  duplicateSlideObject,
  slidesLessonContentSchema,
  type ShapeVariant,
  type Slide,
  type SlideBackground,
  type SlideObject,
  type SlideObjectType,
  type SlidesLessonContent,
} from "@certkraft/slides";
import type { SaveStatus } from "../components/EditorRibbon";
import {
  isLessonDetailResponse,
  isSlidesLessonContent,
  type CourseLessonSummary,
} from "../lib/course-format";
import type { MediaItem } from "../lib/media-api";
import { useUndoRedo } from "./useUndoRedo";

export type SlideInspectorTab =
  "background" | "objects" | "properties" | "animations" | "triggers" | "layers";
export type SlideZoomMode = "fit" | "50" | "100" | "150";
export type SlideZOrderAction = "front" | "forward" | "backward" | "back";

interface UseSlideLessonOptions {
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

export function useSlideLesson({
  courseId,
  hasCourse,
  selectedLesson,
  isModalOpen,
  setSaveStatus,
  showToast,
  clearScheduled,
  scheduleDebounced,
  setPendingRetry,
}: UseSlideLessonOptions) {
  const [slideLessons, setSlideLessons] = useState<Record<string, SlidesLessonContent>>({});
  const [selectedSlideIdByLesson, setSelectedSlideIdByLesson] = useState<Record<string, string>>(
    {},
  );
  const [selectedObjectIds, setSelectedObjectIds] = useState<string[]>([]);
  const [editingTextObjectId, setEditingTextObjectId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<SlideInspectorTab>("background");
  const [zoomMode, setZoomMode] = useState<SlideZoomMode>("fit");
  const [clipboardObjects, setClipboardObjects] = useState<SlideObject[]>([]);
  const [slideToDelete, setSlideToDelete] = useState<Slide | null>(null);
  const [mediaPickerRequest, setMediaPickerRequest] = useState<{
    kind: "image";
    onPicked: (item: MediaItem) => void;
  } | null>(null);

  const savedSlidesRef = useRef<Record<string, SlidesLessonContent>>({});
  const loadedLessonIdsRef = useRef<Set<string>>(new Set());

  const selectedLessonId = selectedLesson?.id ?? null;
  const isSlidesLesson = selectedLesson?.type === "slides";

  useEffect(() => {
    if (!hasCourse || !selectedLessonId || !isSlidesLesson) {
      return;
    }
    if (loadedLessonIdsRef.current.has(selectedLessonId)) {
      return;
    }

    const controller = new AbortController();
    const targetLessonId = selectedLessonId;

    async function loadSlidesDetail() {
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
        if (
          controller.signal.aborted ||
          !isLessonDetailResponse(data) ||
          !isSlidesLessonContent(data.lesson.content)
        ) {
          return;
        }
        loadedLessonIdsRef.current.add(targetLessonId);
        savedSlidesRef.current[targetLessonId] = data.lesson.content;
        const slideContent = data.lesson.content;
        setSlideLessons((prev) => ({
          ...prev,
          [targetLessonId]: slideContent,
        }));
      } catch {
        // Leave fallback empty slide initialized cleanly if aborted
      }
    }

    void loadSlidesDetail();
    return () => {
      controller.abort();
    };
  }, [courseId, hasCourse, isSlidesLesson, selectedLessonId]);

  const initEmptySlidesLesson = useCallback((lesson: CourseLessonSummary) => {
    const initial = createDefaultSlidesContent("Slide 1");
    loadedLessonIdsRef.current.add(lesson.id);
    savedSlidesRef.current[lesson.id] = initial;
    setSlideLessons((prev) => ({
      ...prev,
      [lesson.id]: initial,
    }));
    const firstSlide = initial.slides[0];
    if (firstSlide) {
      setSelectedSlideIdByLesson((prev) => ({ ...prev, [lesson.id]: firstSlide.id }));
    }
    setSelectedObjectIds([]);
    setEditingTextObjectId(null);
    setInspectorTab("background");
  }, []);

  const activeContent = useMemo<SlidesLessonContent>(() => {
    if (!selectedLessonId) {
      return createDefaultSlidesContent("Slide 1");
    }
    return slideLessons[selectedLessonId] ?? createDefaultSlidesContent("Slide 1");
  }, [selectedLessonId, slideLessons]);

  const activeSlides = activeContent.slides;

  const activeSlide = useMemo<Slide>(() => {
    const chosenId = selectedLessonId ? selectedSlideIdByLesson[selectedLessonId] : undefined;
    const found = chosenId ? activeSlides.find((s) => s.id === chosenId) : undefined;
    return found ?? activeSlides[0] ?? createDefaultSlide("Slide 1");
  }, [activeSlides, selectedLessonId, selectedSlideIdByLesson]);

  const activeSlideIndex = useMemo(() => {
    const idx = activeSlides.findIndex((s) => s.id === activeSlide.id);
    return idx >= 0 ? idx : 0;
  }, [activeSlide.id, activeSlides]);

  const selectedObjects = useMemo(
    () => activeSlide.objects.filter((obj) => selectedObjectIds.includes(obj.id)),
    [activeSlide.objects, selectedObjectIds],
  );

  const primarySelectedObject = selectedObjects.length === 1 ? (selectedObjects[0] ?? null) : null;

  const commitSlidesContent = useCallback(
    async (targetLessonId: string, nextContent: SlidesLessonContent) => {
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
            isLessonDetailResponse(data) && isSlidesLessonContent(data.lesson.content)
              ? data.lesson.content
              : nextContent;
          savedSlidesRef.current[targetLessonId] = savedContent;
          setSlideLessons((prev) => ({
            ...prev,
            [targetLessonId]: savedContent,
          }));
          setPendingRetry(null);
          setSaveStatus("saved");
        } catch {
          const fallback =
            savedSlidesRef.current[targetLessonId] ?? createDefaultSlidesContent("Slide 1");
          setSlideLessons((prev) => ({
            ...prev,
            [targetLessonId]: fallback,
          }));
          setSaveStatus("error");
          showToast("Couldn't save slides. Rolled back to last saved version.");
          setPendingRetry(async () => {
            setSlideLessons((prev) => ({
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

  const scheduleSlidesSave = useCallback(
    (targetLessonId: string, nextContent: SlidesLessonContent) => {
      clearScheduled("slide-content");
      if (!slidesLessonContentSchema.safeParse(nextContent).success) {
        return;
      }
      scheduleDebounced("slide-content", 800, () =>
        commitSlidesContent(targetLessonId, nextContent),
      );
    },
    [clearScheduled, commitSlidesContent, scheduleDebounced],
  );

  const applySavedSlidesState = useCallback(
    (targetLessonId: string, nextContent: SlidesLessonContent) => {
      setSlideLessons((prev) => ({
        ...prev,
        [targetLessonId]: nextContent,
      }));
      scheduleSlidesSave(targetLessonId, nextContent);
    },
    [scheduleSlidesSave],
  );

  const { record: recordHistory } = useUndoRedo<SlidesLessonContent>({
    activeKey: isSlidesLesson ? selectedLessonId : null,
    currentValue: activeContent,
    isModalOpen: isModalOpen || slideToDelete !== null || mediaPickerRequest !== null,
    onApply: (nextContent) => {
      if (selectedLessonId) {
        applySavedSlidesState(selectedLessonId, nextContent);
        setEditingTextObjectId(null);
      }
    },
  });

  const applySlidesChange = useCallback(
    (nextContent: SlidesLessonContent) => {
      if (!selectedLessonId) {
        return;
      }
      const prevContent = slideLessons[selectedLessonId] ?? activeContent;
      recordHistory(selectedLessonId, prevContent);
      applySavedSlidesState(selectedLessonId, nextContent);
    },
    [activeContent, applySavedSlidesState, recordHistory, selectedLessonId, slideLessons],
  );

  const previewSlidesLocal = useCallback(
    (nextContent: SlidesLessonContent) => {
      if (!selectedLessonId) {
        return;
      }
      setSlideLessons((prev) => ({
        ...prev,
        [selectedLessonId]: nextContent,
      }));
    },
    [selectedLessonId],
  );

  const commitDraggedSlides = useCallback(
    (beforeSnapshot: SlidesLessonContent, afterContent: SlidesLessonContent) => {
      if (!selectedLessonId) {
        return;
      }
      recordHistory(selectedLessonId, beforeSnapshot);
      applySavedSlidesState(selectedLessonId, afterContent);
    },
    [applySavedSlidesState, recordHistory, selectedLessonId],
  );

  const updateActiveSlide = useCallback(
    (updater: (slide: Slide) => Slide) => {
      const nextSlides = activeSlides.map((slide) =>
        slide.id === activeSlide.id ? updater(slide) : slide,
      );
      applySlidesChange({ slides: nextSlides });
    },
    [activeSlide.id, activeSlides, applySlidesChange],
  );

  const selectSlide = useCallback(
    (slideId: string) => {
      if (!selectedLessonId) {
        return;
      }
      setSelectedSlideIdByLesson((prev) => ({ ...prev, [selectedLessonId]: slideId }));
      setSelectedObjectIds([]);
      setEditingTextObjectId(null);
      setInspectorTab("background");
    },
    [selectedLessonId],
  );

  const selectObjects = useCallback((objectIds: string[], openProperties = true) => {
    setSelectedObjectIds(objectIds);
    setEditingTextObjectId(null);
    if (openProperties && objectIds.length === 1) {
      setInspectorTab("properties");
    } else if (objectIds.length === 0) {
      setInspectorTab((prev) => (prev === "properties" ? "background" : prev));
    }
  }, []);

  const addSlide = useCallback(() => {
    const newSlide = createDefaultSlide(`Slide ${activeSlides.length + 1}`);
    const nextSlides = [...activeSlides, newSlide];
    applySlidesChange({ slides: nextSlides });
    if (selectedLessonId) {
      setSelectedSlideIdByLesson((prev) => ({ ...prev, [selectedLessonId]: newSlide.id }));
    }
    setSelectedObjectIds([]);
    setEditingTextObjectId(null);
  }, [activeSlides, applySlidesChange, selectedLessonId]);

  const renameSlide = useCallback(
    (slideId: string, newTitle: string) => {
      const trimmed = newTitle.trim();
      if (!trimmed) {
        return;
      }
      const nextSlides = activeSlides.map((s) => (s.id === slideId ? { ...s, title: trimmed } : s));
      applySlidesChange({ slides: nextSlides });
    },
    [activeSlides, applySlidesChange],
  );

  const duplicateSlideById = useCallback(
    (slideId: string) => {
      const idx = activeSlides.findIndex((s) => s.id === slideId);
      const source = activeSlides[idx];
      if (idx < 0 || !source) {
        return;
      }
      const clone = duplicateSlide(source);
      const nextSlides = [...activeSlides.slice(0, idx + 1), clone, ...activeSlides.slice(idx + 1)];
      applySlidesChange({ slides: nextSlides });
      if (selectedLessonId) {
        setSelectedSlideIdByLesson((prev) => ({ ...prev, [selectedLessonId]: clone.id }));
      }
      setSelectedObjectIds([]);
    },
    [activeSlides, applySlidesChange, selectedLessonId],
  );

  const moveSlide = useCallback(
    (slideId: string, direction: "up" | "down") => {
      const idx = activeSlides.findIndex((s) => s.id === slideId);
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      if (idx < 0 || swapIdx < 0 || swapIdx >= activeSlides.length) {
        return;
      }
      const nextSlides = [...activeSlides];
      const curr = nextSlides[idx];
      const target = nextSlides[swapIdx];
      if (!curr || !target) {
        return;
      }
      nextSlides[idx] = target;
      nextSlides[swapIdx] = curr;
      applySlidesChange({ slides: nextSlides });
    },
    [activeSlides, applySlidesChange],
  );

  const confirmDeleteSlide = useCallback(() => {
    if (!slideToDelete || activeSlides.length <= 1) {
      setSlideToDelete(null);
      return;
    }
    const idx = activeSlides.findIndex((s) => s.id === slideToDelete.id);
    const nextSlides = activeSlides.filter((s) => s.id !== slideToDelete.id);
    applySlidesChange({ slides: nextSlides });
    if (selectedLessonId && activeSlide.id === slideToDelete.id) {
      const fallback = nextSlides[Math.min(idx, nextSlides.length - 1)] ?? nextSlides[0];
      if (fallback) {
        setSelectedSlideIdByLesson((prev) => ({ ...prev, [selectedLessonId]: fallback.id }));
      }
    }
    setSelectedObjectIds([]);
    setEditingTextObjectId(null);
    setSlideToDelete(null);
  }, [activeSlide.id, activeSlides, applySlidesChange, selectedLessonId, slideToDelete]);

  const updateSlideBackground = useCallback(
    (background: SlideBackground) => {
      updateActiveSlide((slide) => ({ ...slide, background }));
    },
    [updateActiveSlide],
  );

  const applyBackgroundToAllSlides = useCallback(
    (background: SlideBackground) => {
      const nextSlides = activeSlides.map((slide) => ({
        ...slide,
        background: structuredClone(background),
      }));
      applySlidesChange({ slides: nextSlides });
    },
    [activeSlides, applySlidesChange],
  );

  const updateSlideNotes = useCallback(
    (notes: string) => {
      updateActiveSlide((slide) => ({ ...slide, notes }));
    },
    [updateActiveSlide],
  );

  const insertObjectDirect = useCallback(
    (newObj: SlideObject) => {
      updateActiveSlide((slide) => ({
        ...slide,
        objects: [...slide.objects, newObj],
      }));
      setSelectedObjectIds([newObj.id]);
      setEditingTextObjectId(null);
      setInspectorTab("properties");
    },
    [updateActiveSlide],
  );

  const handleInsertObject = useCallback(
    (type: SlideObjectType, options?: { shape?: ShapeVariant }) => {
      if (type === "image") {
        setMediaPickerRequest({
          kind: "image",
          onPicked: (picked) => {
            const base = createDefaultSlideObject("image");
            const obj: SlideObject =
              base.type === "image"
                ? {
                    ...base,
                    mediaId: picked.id,
                    altText: picked.altText ?? "",
                    name: picked.originalName || base.name,
                  }
                : base;
            insertObjectDirect(obj);
            setMediaPickerRequest(null);
          },
        });
        return;
      }
      insertObjectDirect(createDefaultSlideObject(type, options));
    },
    [insertObjectDirect],
  );

  const updateObject = useCallback(
    (updated: SlideObject) => {
      updateActiveSlide((slide) => ({
        ...slide,
        objects: slide.objects.map((obj) => (obj.id === updated.id ? updated : obj)),
      }));
    },
    [updateActiveSlide],
  );

  const toggleObjectLock = useCallback(
    (objectId: string) => {
      updateActiveSlide((slide) => ({
        ...slide,
        objects: slide.objects.map((obj) =>
          obj.id === objectId ? { ...obj, locked: !obj.locked } : obj,
        ),
      }));
    },
    [updateActiveSlide],
  );

  const toggleObjectHidden = useCallback(
    (objectId: string) => {
      updateActiveSlide((slide) => ({
        ...slide,
        objects: slide.objects.map((obj) =>
          obj.id === objectId ? { ...obj, hidden: !obj.hidden } : obj,
        ),
      }));
    },
    [updateActiveSlide],
  );

  const reorderObjectZ = useCallback(
    (objectId: string, action: SlideZOrderAction) => {
      updateActiveSlide((slide) => {
        const idx = slide.objects.findIndex((o) => o.id === objectId);
        if (idx < 0) {
          return slide;
        }
        const arr = [...slide.objects];
        const [item] = arr.splice(idx, 1);
        if (!item) {
          return slide;
        }
        if (action === "front") {
          arr.push(item);
        } else if (action === "back") {
          arr.unshift(item);
        } else if (action === "forward") {
          arr.splice(Math.min(arr.length, idx + 1), 0, item);
        } else {
          arr.splice(Math.max(0, idx - 1), 0, item);
        }
        return { ...slide, objects: arr };
      });
    },
    [updateActiveSlide],
  );

  const copySelectedObjects = useCallback(() => {
    if (selectedObjects.length === 0) {
      return;
    }
    setClipboardObjects(selectedObjects.map((o) => structuredClone(o)));
  }, [selectedObjects]);

  const deleteSelectedObjects = useCallback(() => {
    if (selectedObjectIds.length === 0) {
      return;
    }
    const removeSet = new Set(selectedObjectIds);
    updateActiveSlide((slide) => ({
      ...slide,
      objects: slide.objects.filter((o) => !removeSet.has(o.id)),
    }));
    setSelectedObjectIds([]);
    setEditingTextObjectId(null);
    setInspectorTab((prev) => (prev === "properties" ? "background" : prev));
  }, [selectedObjectIds, updateActiveSlide]);

  const cutSelectedObjects = useCallback(() => {
    if (selectedObjects.length === 0) {
      return;
    }
    setClipboardObjects(selectedObjects.map((o) => structuredClone(o)));
    deleteSelectedObjects();
  }, [deleteSelectedObjects, selectedObjects]);

  const pasteObjects = useCallback(() => {
    if (clipboardObjects.length === 0) {
      return;
    }
    const clones = clipboardObjects.map((obj) => duplicateSlideObject(obj, 20));
    updateActiveSlide((slide) => ({
      ...slide,
      objects: [...slide.objects, ...clones],
    }));
    setSelectedObjectIds(clones.map((c) => c.id));
    if (clones.length === 1) {
      setInspectorTab("properties");
    }
  }, [clipboardObjects, updateActiveSlide]);

  const duplicateSelectedObjects = useCallback(() => {
    if (selectedObjects.length === 0) {
      return;
    }
    const clones = selectedObjects.map((obj) => duplicateSlideObject(obj, 20));
    updateActiveSlide((slide) => ({
      ...slide,
      objects: [...slide.objects, ...clones],
    }));
    setSelectedObjectIds(clones.map((c) => c.id));
    if (clones.length === 1) {
      setInspectorTab("properties");
    }
  }, [selectedObjects, updateActiveSlide]);

  const nudgeSelectedObjects = useCallback(
    (dx: number, dy: number) => {
      const selectedSet = new Set(selectedObjectIds);
      const hasMovable = activeSlide.objects.some((o) => selectedSet.has(o.id) && !o.locked);
      if (!hasMovable) {
        return;
      }
      updateActiveSlide((slide) => ({
        ...slide,
        objects: slide.objects.map((o) =>
          selectedSet.has(o.id) && !o.locked
            ? { ...o, x: Math.round(o.x + dx), y: Math.round(o.y + dy) }
            : o,
        ),
      }));
    },
    [activeSlide.objects, selectedObjectIds, updateActiveSlide],
  );

  const resetSlideSelection = useCallback(() => {
    setSelectedObjectIds([]);
    setEditingTextObjectId(null);
    setInspectorTab("background");
  }, []);

  return {
    slideLessons,
    activeContent,
    activeSlides,
    activeSlide,
    activeSlideIndex,
    selectedObjectIds,
    selectedObjects,
    primarySelectedObject,
    editingTextObjectId,
    setEditingTextObjectId,
    inspectorTab,
    setInspectorTab,
    zoomMode,
    setZoomMode,
    clipboardObjects,
    slideToDelete,
    setSlideToDelete,
    mediaPickerRequest,
    setMediaPickerRequest,
    initEmptySlidesLesson,
    selectSlide,
    selectObjects,
    addSlide,
    renameSlide,
    duplicateSlideById,
    moveSlide,
    confirmDeleteSlide,
    updateSlideBackground,
    applyBackgroundToAllSlides,
    updateSlideNotes,
    handleInsertObject,
    updateObject,
    toggleObjectLock,
    toggleObjectHidden,
    reorderObjectZ,
    copySelectedObjects,
    cutSelectedObjects,
    pasteObjects,
    duplicateSelectedObjects,
    deleteSelectedObjects,
    nudgeSelectedObjects,
    previewSlidesLocal,
    commitDraggedSlides,
    resetSlideSelection,
  };
}
