import type { Express } from "express";
import { getRequestAuth } from "../auth/middleware.js";
import type { CourseRecord, DatabaseClient } from "../auth/types.js";
import {
  createCourseBodySchema,
  listCoursesQuerySchema,
  patchCourseBodySchema,
  type CourseDetailResponse,
  type CourseSummary,
  type CreateCourseResponse,
} from "../schemas/course.js";
import { formatZodError } from "../schemas/validation.js";
import { findOwnedCourse, toLessonSummary } from "./course-helpers.js";

function getCourseActivityTime(course: CourseRecord): number {
  const opened = course.lastOpenedAt ? course.lastOpenedAt.getTime() : 0;
  return Math.max(opened, course.updatedAt.getTime());
}

export function registerCourseRoutes(app: Express, db: DatabaseClient): void {
  app.get("/api/courses", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const parsed = listCoursesQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json(formatZodError(parsed.error, "Invalid course query parameters."));
        return;
      }

      const search = parsed.data.search;
      const rows = await db.course.findMany({
        where: {
          ownerId: auth.user.id,
          ...(search ? { title: { contains: search } } : {}),
        },
        include: {
          _count: {
            select: { lessons: true },
          },
        },
      });

      rows.sort((a, b) => {
        const diff = getCourseActivityTime(b) - getCourseActivityTime(a);
        if (diff !== 0) {
          return diff;
        }
        return b.updatedAt.getTime() - a.updatedAt.getTime();
      });

      const courses: CourseSummary[] = rows.map((row) => ({
        id: row.id,
        title: row.title,
        themeColor: row.themeColor,
        lessonCount: row._count.lessons,
        updatedAt: row.updatedAt.toISOString(),
        lastOpenedAt: row.lastOpenedAt ? row.lastOpenedAt.toISOString() : null,
      }));

      res.status(200).json({ courses });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/courses", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const parsed = createCourseBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(formatZodError(parsed.error, "Please check the course details."));
        return;
      }

      const { title, startWith, themeColor } = parsed.data;

      const created = await db.$transaction(async (tx) => {
        const course = await tx.course.create({
          data: {
            ownerId: auth.user.id,
            title,
            themeColor,
          },
        });

        let firstLessonId: string | null = null;
        if (startWith === "content") {
          const lesson = await tx.lesson.create({
            data: {
              courseId: course.id,
              title: "Lesson 1",
              type: "content",
              orderNo: 1,
              content: {
                title: "Lesson 1",
                blocks: [],
              },
            },
          });
          firstLessonId = lesson.id;
        }

        const payload: CreateCourseResponse = {
          course: {
            id: course.id,
            title: course.title,
            themeColor: course.themeColor,
            lessonCount: firstLessonId ? 1 : 0,
          },
          firstLessonId,
        };

        return payload;
      });

      res.status(201).json(created);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/courses/:id", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const existing = await findOwnedCourse(db, req.params.id, auth.user.id);
      if (!existing) {
        res.status(404).json({ error: "Course not found" });
        return;
      }

      const now = new Date();
      const updated = await db.course.update({
        where: { id: existing.id },
        data: { lastOpenedAt: now },
      });

      const payload: CourseDetailResponse = {
        course: {
          id: existing.id,
          title: existing.title,
          themeColor: existing.themeColor,
          lessonCount: existing.lessons.length,
          updatedAt: updated.updatedAt.toISOString(),
          lastOpenedAt: now.toISOString(),
        },
        lessons: existing.lessons.map(toLessonSummary),
      };

      res.status(200).json(payload);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/courses/:id", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const parsed = patchCourseBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(formatZodError(parsed.error, "Please check the course details."));
        return;
      }

      const existing = await findOwnedCourse(db, req.params.id, auth.user.id);
      if (!existing) {
        res.status(404).json({ error: "Course not found" });
        return;
      }

      const updated = await db.course.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
          ...(parsed.data.themeColor !== undefined ? { themeColor: parsed.data.themeColor } : {}),
          updatedAt: new Date(),
        },
      });

      const summary: CourseSummary = {
        id: updated.id,
        title: updated.title,
        themeColor: updated.themeColor,
        lessonCount: existing.lessons.length,
        updatedAt: updated.updatedAt.toISOString(),
        lastOpenedAt: updated.lastOpenedAt ? updated.lastOpenedAt.toISOString() : null,
      };

      res.status(200).json({ course: summary });
    } catch (error) {
      next(error);
    }
  });
}
