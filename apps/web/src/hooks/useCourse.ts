import { useCallback, useEffect, useRef, useState } from "react";
import {
  isCourseDetailResponse,
  isLessonsListResponse,
  isSingleLessonResponse,
  type CourseLessonSummary,
  type CourseSummary,
  type LessonNextButton,
} from "../lib/course-format";
import type { SaveStatus } from "../components/EditorRibbon";

export type LessonPatchPayload = {
  title?: string;
  authorNotes?: string | null;
  hidden?: boolean;
  nextButton?: LessonNextButton;
};

interface UseCourseOptions {
  courseId: string;
  lessonId?: string;
  navigate: (to: string, options?: { replace?: boolean }) => void;
  setSaveStatus: (status: SaveStatus) => void;
  showToast: (message: string) => void;
  clearScheduled: (key: string) => void;
  scheduleDebounced: (key: string, delayMs: number, task: () => Promise<void>) => void;
  setPendingRetry: (retryFn: (() => Promise<void>) | null) => void;
}

export function useCourse({
  courseId,
  lessonId,
  navigate,
  setSaveStatus,
  showToast,
  clearScheduled,
  scheduleDebounced,
  setPendingRetry,
}: UseCourseOptions) {
  const [course, setCourse] = useState<CourseSummary | null>(null);
  const [lessons, setLessons] = useState<CourseLessonSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isAddingLesson, setIsAddingLesson] = useState(false);
  const [isDeletingLesson, setIsDeletingLesson] = useState(false);

  const savedLessonsRef = useRef<CourseLessonSummary[]>([]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCourse() {
      setIsLoading(true);
      setNotFound(false);
      setLoadError(null);

      try {
        const response = await fetch(`/api/courses/${encodeURIComponent(courseId)}`, {
          credentials: "include",
          signal: controller.signal,
        });

        if (response.status === 404) {
          if (!controller.signal.aborted) {
            setNotFound(true);
          }
          return;
        }

        if (!response.ok) {
          throw new Error("Could not load course.");
        }

        const data: unknown = await response.json();
        if (!isCourseDetailResponse(data)) {
          throw new Error("Received an unexpected response from the server.");
        }

        if (!controller.signal.aborted) {
          setCourse(data.course);
          setLessons(data.lessons);
          savedLessonsRef.current = data.lessons;
        }
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        setLoadError(error instanceof Error ? error.message : "Could not load course.");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadCourse();
    return () => {
      controller.abort();
    };
  }, [courseId]);

  useEffect(() => {
    if (isLoading || notFound || loadError || !course) {
      return;
    }
    if (lessons.length > 0) {
      const hasMatch = lessonId ? lessons.some((l) => l.id === lessonId) : false;
      if (!hasMatch && lessons[0]) {
        navigate(`/courses/${course.id}/lessons/${lessons[0].id}`, { replace: true });
      }
    } else if (lessonId) {
      navigate(`/courses/${course.id}`, { replace: true });
    }
  }, [isLoading, notFound, loadError, course, lessons, lessonId, navigate]);

  const selectedLesson = lessons.find((item) => item.id === lessonId) ?? lessons[0] ?? null;

  const commitLessonPatch = useCallback(
    async (targetLessonId: string, patch: LessonPatchPayload) => {
      const execute = async () => {
        setSaveStatus("saving");
        try {
          const response = await fetch(`/api/lessons/${encodeURIComponent(targetLessonId)}`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify(patch),
          });

          if (!response.ok) {
            throw new Error("Save failed");
          }

          const data: unknown = await response.json();
          if (!isSingleLessonResponse(data)) {
            throw new Error("Unexpected response");
          }

          savedLessonsRef.current = savedLessonsRef.current.map((item) =>
            item.id === targetLessonId ? data.lesson : item,
          );
          setLessons((prev) =>
            prev.map((item) => (item.id === targetLessonId ? data.lesson : item)),
          );
          setPendingRetry(null);
          setSaveStatus("saved");
        } catch {
          setLessons(savedLessonsRef.current);
          setSaveStatus("error");
          showToast("Couldn't save changes. Rolled back to last saved version.");
          setPendingRetry(async () => {
            setLessons((prev) =>
              prev.map((item) => (item.id === targetLessonId ? { ...item, ...patch } : item)),
            );
            await execute();
          });
        }
      };

      await execute();
    },
    [setPendingRetry, setSaveStatus, showToast],
  );

  const updateLessonOptimistic = useCallback(
    (targetLessonId: string, patch: LessonPatchPayload, debounced: boolean) => {
      clearScheduled("lesson-meta");

      setLessons((prev) =>
        prev.map((item) => (item.id === targetLessonId ? { ...item, ...patch } : item)),
      );

      if (patch.title !== undefined && patch.title.trim().length === 0) {
        return;
      }

      const payload: LessonPatchPayload =
        patch.title !== undefined ? { ...patch, title: patch.title.trim() } : patch;

      if (!debounced) {
        void commitLessonPatch(targetLessonId, payload);
        return;
      }

      scheduleDebounced("lesson-meta", 600, () => commitLessonPatch(targetLessonId, payload));
    },
    [clearScheduled, commitLessonPatch, scheduleDebounced],
  );

  const restoreSavedLessonTitle = useCallback((targetLessonId: string) => {
    const saved = savedLessonsRef.current.find((item) => item.id === targetLessonId);
    if (!saved) {
      return;
    }
    setLessons((prev) =>
      prev.map((item) => (item.id === targetLessonId ? { ...item, title: saved.title } : item)),
    );
  }, []);

  const addLesson = useCallback(
    async (lessonType: "content" | "slides", onCreated?: (lesson: CourseLessonSummary) => void) => {
      if (!course || isAddingLesson) {
        return;
      }
      setIsAddingLesson(true);
      setSaveStatus("saving");

      try {
        const response = await fetch(`/api/courses/${encodeURIComponent(course.id)}/lessons`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({ type: lessonType }),
        });

        if (!response.ok) {
          throw new Error("Could not add lesson.");
        }

        const data: unknown = await response.json();
        if (!isSingleLessonResponse(data)) {
          throw new Error("Unexpected response");
        }

        onCreated?.(data.lesson);
        const nextLessons = [...lessons, data.lesson];
        setLessons(nextLessons);
        savedLessonsRef.current = nextLessons;
        setSaveStatus("saved");
        navigate(`/courses/${course.id}/lessons/${data.lesson.id}`);
      } catch {
        setSaveStatus("error");
        showToast(
          lessonType === "slides"
            ? "Could not add interactive lesson."
            : "Could not add content lesson.",
        );
      } finally {
        setIsAddingLesson(false);
      }
    },
    [course, isAddingLesson, lessons, navigate, setSaveStatus, showToast],
  );

  const addContentLesson = useCallback(
    (onCreated?: (lesson: CourseLessonSummary) => void) => addLesson("content", onCreated),
    [addLesson],
  );

  const addInteractiveLesson = useCallback(
    (onCreated?: (lesson: CourseLessonSummary) => void) => addLesson("slides", onCreated),
    [addLesson],
  );

  const moveLesson = useCallback(
    async (targetLessonId: string, direction: "up" | "down") => {
      if (!course) {
        return;
      }
      const index = lessons.findIndex((item) => item.id === targetLessonId);
      const swapIndex = direction === "up" ? index - 1 : index + 1;
      if (index < 0 || swapIndex < 0 || swapIndex >= lessons.length) {
        return;
      }

      const reordered = [...lessons];
      const current = reordered[index];
      const swapTarget = reordered[swapIndex];
      if (!current || !swapTarget) {
        return;
      }
      reordered[index] = { ...swapTarget, orderNo: index + 1 };
      reordered[swapIndex] = { ...current, orderNo: swapIndex + 1 };

      setLessons(reordered);
      setSaveStatus("saving");

      try {
        const response = await fetch(
          `/api/courses/${encodeURIComponent(course.id)}/lessons/order`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify({ lessonIds: reordered.map((item) => item.id) }),
          },
        );

        if (!response.ok) {
          throw new Error("Failed to reorder lessons");
        }

        const data: unknown = await response.json();
        if (!isLessonsListResponse(data)) {
          throw new Error("Unexpected response");
        }

        setLessons(data.lessons);
        savedLessonsRef.current = data.lessons;
        setSaveStatus("saved");
      } catch {
        setLessons(savedLessonsRef.current);
        setSaveStatus("error");
        showToast("Could not reorder lessons.");
      }
    },
    [course, lessons, setSaveStatus, showToast],
  );

  const deleteLesson = useCallback(
    async (targetLessonId: string): Promise<boolean> => {
      if (!course || isDeletingLesson) {
        return false;
      }
      const deletedIndex = lessons.findIndex((item) => item.id === targetLessonId);
      setIsDeletingLesson(true);
      setSaveStatus("saving");

      try {
        const response = await fetch(`/api/lessons/${encodeURIComponent(targetLessonId)}`, {
          method: "DELETE",
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Failed to delete lesson");
        }

        const data: unknown = await response.json();
        if (!isLessonsListResponse(data)) {
          throw new Error("Unexpected response");
        }

        setLessons(data.lessons);
        savedLessonsRef.current = data.lessons;
        setSaveStatus("saved");

        if (data.lessons.length === 0) {
          navigate(`/courses/${course.id}`, { replace: true });
        } else if (selectedLesson?.id === targetLessonId) {
          const fallbackIdx = Math.min(
            Math.max(0, deletedIndex),
            Math.max(0, data.lessons.length - 1),
          );
          const neighbour = data.lessons[fallbackIdx] ?? data.lessons[0];
          if (neighbour) {
            navigate(`/courses/${course.id}/lessons/${neighbour.id}`, { replace: true });
          }
        }
        return true;
      } catch {
        setSaveStatus("error");
        showToast("Could not delete lesson.");
        return false;
      } finally {
        setIsDeletingLesson(false);
      }
    },
    [course, isDeletingLesson, lessons, navigate, selectedLesson?.id, setSaveStatus, showToast],
  );

  return {
    course,
    setCourse,
    lessons,
    selectedLesson,
    isLoading,
    notFound,
    loadError,
    isAddingLesson,
    isDeletingLesson,
    updateLessonOptimistic,
    restoreSavedLessonTitle,
    addContentLesson,
    addInteractiveLesson,
    moveLesson,
    deleteLesson,
  };
}
