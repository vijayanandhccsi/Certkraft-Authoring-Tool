import request from "supertest";
import { expect } from "vitest";
import type { Express } from "express";
import { hashPassword, SESSION_COOKIE_NAME } from "../auth/crypto.js";
import type {
  CourseRecord,
  CourseTransactionClient,
  CourseWithLessonsRecord,
  CreatedCourseRow,
  DatabaseClient,
  LessonSummaryRow,
  MediaRecord,
  SessionWithUserRecord,
  UserRecord,
} from "../auth/types.js";

export interface StoredSession {
  id: string;
  userId: string;
  expiresAt: Date;
  createdAt: Date;
  lastUsedAt: Date;
}

export interface StoredLesson extends LessonSummaryRow {
  courseId: string;
  content: unknown;
}

export interface MockDbOptions {
  failHealth?: boolean;
  failCourseUpdateInTx?: boolean;
  failLessonUpdateInTx?: boolean;
  failThrowOnCourseFind?: boolean;
  courses?: CourseRecord[];
  lessons?: StoredLesson[];
}

export async function createTestUsers(): Promise<{
  validUser: UserRecord;
  otherUser: UserRecord;
}> {
  const passwordHash = await hashPassword("correct-horse-battery");
  return {
    validUser: {
      id: "11111111-1111-4111-8111-111111111111",
      email: "author@certkraft.in",
      name: "Asha Rao",
      role: "author",
      passwordHash,
    },
    otherUser: {
      id: "22222222-2222-4222-8222-222222222222",
      email: "other@certkraft.in",
      name: "Other Author",
      role: "author",
      passwordHash,
    },
  };
}

export function buildCoursesFixture(): {
  courses: CourseRecord[];
  lessons: StoredLesson[];
} {
  return {
    courses: [
      {
        id: "c1111111-1111-4111-8111-111111111111",
        ownerId: "11111111-1111-4111-8111-111111111111",
        title: "Older Opened Course",
        themeColor: "#0E5A8A",
        createdAt: new Date("2026-12-01T10:00:00Z"),
        updatedAt: new Date("2026-12-02T10:00:00Z"),
        lastOpenedAt: new Date("2026-12-03T10:00:00Z"),
        _count: { lessons: 1 },
      },
      {
        id: "c2222222-2222-4222-8222-222222222222",
        ownerId: "11111111-1111-4111-8111-111111111111",
        title: "Spotting Phishing Emails",
        themeColor: "#DC2626",
        createdAt: new Date("2026-12-01T10:00:00Z"),
        updatedAt: new Date("2026-12-05T10:00:00Z"),
        lastOpenedAt: new Date("2026-12-12T08:00:00Z"),
        _count: { lessons: 3 },
      },
      {
        id: "c3333333-3333-4333-8333-333333333333",
        ownerId: "11111111-1111-4111-8111-111111111111",
        title: "Recently Updated Without Open",
        themeColor: "#16A34A",
        createdAt: new Date("2026-12-01T10:00:00Z"),
        updatedAt: new Date("2026-12-10T12:00:00Z"),
        lastOpenedAt: null,
        _count: { lessons: 3 },
      },
      {
        id: "c4444444-4444-4444-8444-444444444444",
        ownerId: "22222222-2222-4222-8222-222222222222",
        title: "Other User Phishing Course",
        themeColor: "#4F46E5",
        createdAt: new Date("2026-12-01T10:00:00Z"),
        updatedAt: new Date("2026-12-12T10:00:00Z"),
        lastOpenedAt: new Date("2026-12-12T10:00:00Z"),
        _count: { lessons: 1 },
      },
    ],
    lessons: [
      {
        id: "l1",
        courseId: "c3333333-3333-4333-8333-333333333333",
        title: "Intro",
        type: "content",
        orderNo: 1,
        authorNotes: null,
        hidden: false,
        nextButton: "course_default",
        content: { title: "Intro", blocks: [] },
      },
      {
        id: "l2",
        courseId: "c3333333-3333-4333-8333-333333333333",
        title: "Core Concepts",
        type: "content",
        orderNo: 2,
        authorNotes: "Check tone",
        hidden: false,
        nextButton: "always",
        content: { title: "Core Concepts", blocks: [] },
      },
      {
        id: "l3",
        courseId: "c3333333-3333-4333-8333-333333333333",
        title: "Wrap-up",
        type: "content",
        orderNo: 3,
        authorNotes: null,
        hidden: true,
        nextButton: "hidden",
        content: { title: "Wrap-up", blocks: [] },
      },
      {
        id: "other-lesson",
        courseId: "c4444444-4444-4444-8444-444444444444",
        title: "Other Lesson",
        type: "content",
        orderNo: 1,
        authorNotes: null,
        hidden: false,
        nextButton: "course_default",
        content: { title: "Other Lesson", blocks: [] },
      },
    ],
  };
}

export function createMockDb(users: UserRecord[], options: MockDbOptions = {}) {
  const userByEmail = new Map<string, UserRecord>(users.map((u) => [u.email, u]));
  const userById = new Map<string, UserRecord>(users.map((u) => [u.id, u]));
  const sessions = new Map<string, StoredSession>();
  const courses: CreatedCourseRow[] = (options.courses ?? []).map((c) => ({
    id: c.id,
    ownerId: c.ownerId,
    title: c.title,
    themeColor: c.themeColor,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    lastOpenedAt: c.lastOpenedAt,
  }));
  const initialLessonCounts = new Map<string, number>(
    (options.courses ?? []).map((c) => [c.id, c._count.lessons]),
  );
  const lessons: StoredLesson[] = (options.lessons ?? []).map((l) => ({ ...l }));
  const mediaItems: MediaRecord[] = [];
  let idCounter = 1;

  function toSummary(row: StoredLesson): LessonSummaryRow {
    return {
      id: row.id,
      title: row.title,
      type: row.type,
      orderNo: row.orderNo,
      authorNotes: row.authorNotes,
      hidden: row.hidden,
      nextButton: row.nextButton,
    };
  }

  const txClient: CourseTransactionClient = {
    course: {
      create({ data }) {
        const now = new Date();
        const row: CreatedCourseRow = {
          id: `00000000-0000-4000-8000-${String(idCounter++).padStart(12, "0")}`,
          ownerId: data.ownerId,
          title: data.title,
          themeColor: data.themeColor,
          createdAt: now,
          updatedAt: now,
          lastOpenedAt: null,
        };
        courses.push(row);
        return Promise.resolve(row);
      },
      update({ where, data }) {
        if (options.failCourseUpdateInTx) {
          return Promise.reject(new Error("Simulated course update failure in transaction"));
        }
        const course = courses.find((item) => item.id === where.id);
        if (!course) {
          return Promise.reject(new Error("Course not found"));
        }
        if (data.title !== undefined) {
          course.title = data.title;
        }
        if (data.themeColor !== undefined) {
          course.themeColor = data.themeColor;
        }
        if (data.updatedAt !== undefined) {
          course.updatedAt = data.updatedAt;
        }
        return Promise.resolve(course);
      },
    },
    lesson: {
      create({ data }) {
        const lesson: StoredLesson = {
          id: `10000000-0000-4000-8000-${String(idCounter++).padStart(12, "0")}`,
          courseId: data.courseId,
          title: data.title,
          type: data.type,
          orderNo: data.orderNo,
          authorNotes: null,
          hidden: false,
          nextButton: "course_default",
          content: data.content,
        };
        lessons.push(lesson);
        return Promise.resolve(toSummary(lesson));
      },
      findMany({ where }) {
        const rows = lessons
          .filter((item) => item.courseId === where.courseId)
          .sort((a, b) => a.orderNo - b.orderNo)
          .map(toSummary);
        return Promise.resolve(rows);
      },
      update({ where, data }) {
        if (options.failLessonUpdateInTx) {
          return Promise.reject(new Error("Simulated lesson update failure in transaction"));
        }
        const row = lessons.find((item) => item.id === where.id);
        if (!row) {
          return Promise.reject(new Error("Lesson not found"));
        }
        if (data.title !== undefined) {
          row.title = data.title;
        }
        if (data.authorNotes !== undefined) {
          row.authorNotes = data.authorNotes;
        }
        if (data.hidden !== undefined) {
          row.hidden = data.hidden;
        }
        if (data.nextButton !== undefined) {
          row.nextButton = data.nextButton;
        }
        if (data.orderNo !== undefined) {
          row.orderNo = data.orderNo;
        }
        if (data.content !== undefined) {
          row.content = data.content;
        }
        return Promise.resolve(toSummary(row));
      },
      delete({ where }) {
        const idx = lessons.findIndex((item) => item.id === where.id);
        if (idx >= 0) {
          lessons.splice(idx, 1);
        }
        return Promise.resolve({});
      },
    },
  };

  const db: DatabaseClient = {
    $queryRaw() {
      if (options.failHealth) {
        return Promise.reject(new Error("Database unreachable"));
      }
      return Promise.resolve([{ "1": 1 }]);
    },
    async $transaction(fn) {
      const courseSnapshot = courses.map((c) => ({ ...c }));
      const lessonSnapshot = lessons.map((l) => ({ ...l }));
      try {
        return await fn(txClient);
      } catch (err) {
        courses.splice(0, courses.length, ...courseSnapshot);
        lessons.splice(0, lessons.length, ...lessonSnapshot);
        throw err;
      }
    },
    user: {
      findUnique({ where }) {
        return Promise.resolve(userByEmail.get(where.email) ?? null);
      },
    },
    session: {
      create({ data }) {
        const now = new Date();
        const record: StoredSession = {
          id: data.id,
          userId: data.userId,
          expiresAt: data.expiresAt,
          createdAt: now,
          lastUsedAt: now,
        };
        sessions.set(record.id, record);
        return Promise.resolve(record);
      },
      findUnique({ where }) {
        const stored = sessions.get(where.id);
        if (!stored) {
          return Promise.resolve(null);
        }
        const user = userById.get(stored.userId);
        if (!user) {
          return Promise.resolve(null);
        }
        const result: SessionWithUserRecord = {
          id: stored.id,
          userId: stored.userId,
          expiresAt: stored.expiresAt,
          user,
        };
        return Promise.resolve(result);
      },
      update({ where, data }) {
        const stored = sessions.get(where.id);
        if (stored) {
          stored.lastUsedAt = data.lastUsedAt;
        }
        return Promise.resolve(stored ?? null);
      },
      deleteMany({ where }) {
        let count = 0;
        if (where.id) {
          if (sessions.delete(where.id)) {
            count += 1;
          }
        } else if (where.expiresAt?.lt) {
          const cutoff = where.expiresAt.lt.getTime();
          for (const [id, session] of sessions.entries()) {
            if (session.expiresAt.getTime() < cutoff) {
              sessions.delete(id);
              count += 1;
            }
          }
        }
        return Promise.resolve({ count });
      },
    },
    course: {
      findMany({ where }) {
        if (options.failThrowOnCourseFind) {
          return Promise.reject(new Error("Secret DB connection string leaked in error"));
        }
        const term = where.title?.contains?.toLowerCase();
        const filtered: CourseRecord[] = courses
          .filter((course) => {
            if (course.ownerId !== where.ownerId) {
              return false;
            }
            if (term && !course.title.toLowerCase().includes(term)) {
              return false;
            }
            return true;
          })
          .map((course) => {
            const storedLessons = lessons.filter((l) => l.courseId === course.id);
            const lessonCount =
              storedLessons.length > 0
                ? storedLessons.length
                : (initialLessonCounts.get(course.id) ?? 0);
            return {
              ...course,
              _count: { lessons: lessonCount },
            };
          });
        return Promise.resolve(filtered);
      },
      findFirst({ where }) {
        const course = courses.find(
          (item) => item.id === where.id && item.ownerId === where.ownerId,
        );
        if (!course) {
          return Promise.resolve(null);
        }
        const courseLessons = lessons
          .filter((l) => l.courseId === course.id)
          .sort((a, b) => a.orderNo - b.orderNo)
          .map(toSummary);
        const result: CourseWithLessonsRecord = {
          ...course,
          lessons: courseLessons,
        };
        return Promise.resolve(result);
      },
      update({ where, data }) {
        const course = courses.find((item) => item.id === where.id);
        if (!course) {
          return Promise.reject(new Error("Course not found"));
        }
        if (data.title !== undefined) {
          course.title = data.title;
        }
        if (data.themeColor !== undefined) {
          course.themeColor = data.themeColor;
        }
        if (data.lastOpenedAt !== undefined) {
          course.lastOpenedAt = data.lastOpenedAt;
        }
        if (data.updatedAt !== undefined) {
          course.updatedAt = data.updatedAt;
        }
        return Promise.resolve(course);
      },
    },
    lesson: {
      findFirst({ where }) {
        const lesson = lessons.find(
          (item) =>
            item.id === where.id &&
            (where.courseId === undefined || item.courseId === where.courseId),
        );
        if (!lesson) {
          return Promise.resolve(null);
        }
        const course = courses.find((c) => c.id === lesson.courseId);
        if (!course) {
          return Promise.resolve(null);
        }
        return Promise.resolve({
          ...toSummary(lesson),
          courseId: lesson.courseId,
          content: lesson.content,
          course: {
            id: course.id,
            ownerId: course.ownerId,
          },
        });
      },
      findMany({ where }) {
        const result = lessons
          .filter((lesson) => {
            const course = courses.find((c) => c.id === lesson.courseId);
            return course?.ownerId === where.course.ownerId;
          })
          .map((lesson) => {
            const course = courses.find((c) => c.id === lesson.courseId)!;
            return {
              id: lesson.id,
              title: lesson.title,
              content: lesson.content,
              course: {
                id: course.id,
                title: course.title,
              },
            };
          });
        return Promise.resolve(result);
      },
    },
    media: {
      create({ data }) {
        const record: MediaRecord = {
          id: `20000000-0000-4000-8000-${String(idCounter++).padStart(12, "0")}`,
          ownerId: data.ownerId,
          kind: data.kind,
          originalName: data.originalName,
          storedName: data.storedName,
          mimeType: data.mimeType,
          sizeBytes: data.sizeBytes,
          width: data.width,
          height: data.height,
          durationSec: data.durationSec,
          altText: data.altText,
          createdAt: new Date(Date.now() + idCounter * 1000),
        };
        mediaItems.push(record);
        return Promise.resolve(record);
      },
      findMany({ where }) {
        const term = where.originalName?.contains?.toLowerCase();
        const idSet = where.id?.in ? new Set(where.id.in) : null;
        const rows = mediaItems
          .filter((item) => {
            if (item.ownerId !== where.ownerId) {
              return false;
            }
            if (where.kind && item.kind !== where.kind) {
              return false;
            }
            if (term && !item.originalName.toLowerCase().includes(term)) {
              return false;
            }
            if (idSet && !idSet.has(item.id)) {
              return false;
            }
            return true;
          })
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        return Promise.resolve(rows);
      },
      findFirst({ where }) {
        return Promise.resolve(
          mediaItems.find((item) => item.id === where.id && item.ownerId === where.ownerId) ?? null,
        );
      },
      update({ where, data }) {
        const item = mediaItems.find((m) => m.id === where.id);
        if (!item) {
          return Promise.reject(new Error("Media item not found"));
        }
        if (data.altText !== undefined) {
          item.altText = data.altText;
        }
        if (data.originalName !== undefined) {
          item.originalName = data.originalName;
        }
        return Promise.resolve(item);
      },
      delete({ where }) {
        const idx = mediaItems.findIndex((m) => m.id === where.id);
        if (idx >= 0) {
          mediaItems.splice(idx, 1);
        }
        return Promise.resolve({});
      },
    },
  };

  return { db, sessions, courses, lessons, mediaItems };
}

export function getSetCookieHeaders(res: request.Response): string[] {
  const headers = res.headers as Record<string, unknown>;
  const value = headers["set-cookie"];
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }
  return typeof value === "string" ? [value] : [];
}

export function extractCookieValue(res: request.Response, cookieName: string): string {
  const prefix = `${cookieName}=`;
  for (const header of getSetCookieHeaders(res)) {
    if (header.startsWith(prefix)) {
      const end = header.indexOf(";");
      return end === -1 ? header.slice(prefix.length) : header.slice(prefix.length, end);
    }
  }
  return "";
}

export async function loginAs(app: Express, email: string): Promise<string> {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email, password: "correct-horse-battery" });
  expect(res.status).toBe(200);
  return extractCookieValue(res, SESSION_COOKIE_NAME);
}
