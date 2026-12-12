import { lessonContentSchema, type LessonContent } from "@certkraft/blocks";
import { slidesLessonContentSchema, type SlidesLessonContent } from "@certkraft/slides";

export const COURSE_THEME_SWATCHES = [
  { name: "Ocean", color: "#0E5A8A" },
  { name: "Blue", color: "#2563EB" },
  { name: "Indigo", color: "#4F46E5" },
  { name: "Violet", color: "#7C3AED" },
  { name: "Pink", color: "#DB2777" },
  { name: "Red", color: "#DC2626" },
  { name: "Orange", color: "#EA580C" },
  { name: "Green", color: "#16A34A" },
  { name: "Teal", color: "#0F766E" },
  { name: "Slate", color: "#334155" },
] as const;

export type StartWithOption = "content" | "blank";
export type LessonNextButton = "course_default" | "always" | "after_all_blocks" | "hidden";

export interface CourseSummary {
  id: string;
  title: string;
  themeColor: string;
  lessonCount: number;
  updatedAt: string;
  lastOpenedAt: string | null;
}

export interface CourseLessonSummary {
  id: string;
  title: string;
  type: "content" | "slides";
  orderNo: number;
  authorNotes: string | null;
  hidden: boolean;
  nextButton: LessonNextButton;
}

export interface CreateCourseResponse {
  course: {
    id: string;
    title: string;
    themeColor: string;
    lessonCount: number;
  };
  firstLessonId: string | null;
}

export interface CourseDetailResponse {
  course: CourseSummary;
  lessons: CourseLessonSummary[];
}

export function isCourseSummary(value: unknown): value is CourseSummary {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    typeof obj.title === "string" &&
    typeof obj.themeColor === "string" &&
    typeof obj.lessonCount === "number" &&
    typeof obj.updatedAt === "string" &&
    (obj.lastOpenedAt === null || typeof obj.lastOpenedAt === "string")
  );
}

export function isLessonSummary(value: unknown): value is CourseLessonSummary {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    (item.type === "content" || item.type === "slides") &&
    typeof item.orderNo === "number" &&
    (item.authorNotes === null ||
      item.authorNotes === undefined ||
      typeof item.authorNotes === "string") &&
    typeof item.hidden === "boolean" &&
    (item.nextButton === "course_default" ||
      item.nextButton === "always" ||
      item.nextButton === "after_all_blocks" ||
      item.nextButton === "hidden")
  );
}

export function isCoursesListResponse(value: unknown): value is { courses: CourseSummary[] } {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return Array.isArray(obj.courses) && obj.courses.every(isCourseSummary);
}

export function isCreateCourseResponse(value: unknown): value is CreateCourseResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  if (typeof obj.course !== "object" || obj.course === null) {
    return false;
  }
  const course = obj.course as Record<string, unknown>;
  return (
    typeof course.id === "string" &&
    typeof course.title === "string" &&
    typeof course.themeColor === "string" &&
    typeof course.lessonCount === "number" &&
    (obj.firstLessonId === null || typeof obj.firstLessonId === "string")
  );
}

export function isCourseDetailResponse(value: unknown): value is CourseDetailResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    isCourseSummary(obj.course) && Array.isArray(obj.lessons) && obj.lessons.every(isLessonSummary)
  );
}

export function isSingleCourseResponse(value: unknown): value is { course: CourseSummary } {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return isCourseSummary(obj.course);
}

export function isSingleLessonResponse(value: unknown): value is { lesson: CourseLessonSummary } {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return isLessonSummary(obj.lesson);
}

export function isLessonsListResponse(value: unknown): value is { lessons: CourseLessonSummary[] } {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return Array.isArray(obj.lessons) && obj.lessons.every(isLessonSummary);
}

export type LessonStoredContent = LessonContent | SlidesLessonContent;

export function isSlidesLessonContent(value: unknown): value is SlidesLessonContent {
  return slidesLessonContentSchema.safeParse(value).success;
}

export interface LessonDetailSummary extends CourseLessonSummary {
  content: LessonStoredContent;
}

export function isLessonDetailResponse(value: unknown): value is { lesson: LessonDetailSummary } {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  if (!isLessonSummary(obj.lesson)) {
    return false;
  }
  const lessonObj = obj.lesson as unknown as Record<string, unknown>;
  if (obj.lesson.type === "slides") {
    return slidesLessonContentSchema.safeParse(lessonObj.content).success;
  }
  return lessonContentSchema.safeParse(lessonObj.content).success;
}

export function getGreeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 17) {
    return "Good afternoon";
  }
  return "Good evening";
}

export function getCourseInitials(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const first = words[0]?.[0] ?? "";
    const second = words[1]?.[0] ?? "";
    return `${first}${second}`.toUpperCase();
  }
  const single = words[0] ?? "";
  if (single.length >= 2) {
    return single.slice(0, 2).toUpperCase();
  }
  if (single.length === 1) {
    return single.toUpperCase();
  }
  return "CK";
}

export function formatRelativeTime(isoDate: string, now = new Date()): string {
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) {
    return "recently";
  }
  const diffMs = Math.max(0, now.getTime() - timestamp);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) {
    return "just now";
  }
  if (minutes < 60) {
    return `${minutes} m ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} h ago`;
  }
  const days = Math.floor(hours / 24);
  if (days < 30) {
    return `${days} d ago`;
  }
  return new Date(isoDate).toLocaleDateString();
}

export function formatCourseMeta(
  lessonCount: number,
  updatedAt: string,
  lastOpenedAt: string | null,
  now = new Date(),
): string {
  const lessonLabel = lessonCount === 1 ? "1 lesson" : `${lessonCount} lessons`;
  const updatedMs = new Date(updatedAt).getTime();
  const openedMs = lastOpenedAt ? new Date(lastOpenedAt).getTime() : 0;
  const referenceIso = lastOpenedAt && openedMs >= updatedMs ? lastOpenedAt : updatedAt;
  return `${lessonLabel} · ${formatRelativeTime(referenceIso, now)}`;
}
