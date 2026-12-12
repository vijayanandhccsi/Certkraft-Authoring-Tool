import type { Express } from "express";
import {
  extractContentMediaReferences,
  formatLessonContentValidationError,
  lessonContentSchema,
  validateLessonContentMediaReferences,
  type LessonContent,
} from "@certkraft/blocks";
import {
  createDefaultSlidesContent,
  extractSlidesMediaReferences,
  formatSlidesValidationError,
  slidesLessonContentSchema,
  validateSlidesMediaReferences,
  type SlidesLessonContent,
} from "@certkraft/slides";
import { getRequestAuth } from "../auth/middleware.js";
import type { DatabaseClient } from "../auth/types.js";
import {
  createLessonBodySchema,
  patchLessonBodySchema,
  reorderLessonsBodySchema,
} from "../schemas/course.js";
import { formatZodError } from "../schemas/validation.js";
import {
  findOwnedCourse,
  LESSON_SELECT,
  renumberLessonsInTx,
  toLessonSummary,
} from "./course-helpers.js";

function normalizeStoredContent(
  type: "content" | "slides",
  rawContent: unknown,
  fallbackTitle: string,
): LessonContent | SlidesLessonContent {
  if (type === "slides") {
    const parsed = slidesLessonContentSchema.safeParse(rawContent);
    if (parsed.success) {
      return parsed.data;
    }
    return createDefaultSlidesContent("Slide 1");
  }
  const parsed = lessonContentSchema.safeParse(rawContent);
  if (parsed.success) {
    return parsed.data;
  }
  return {
    title: fallbackTitle,
    blocks: [],
  };
}

export function registerLessonRoutes(app: Express, db: DatabaseClient): void {
  app.post("/api/courses/:id/lessons", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const parsed = createLessonBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json(formatZodError(parsed.error, "Please check the lesson details."));
        return;
      }

      const existing = await findOwnedCourse(db, req.params.id, auth.user.id);
      if (!existing) {
        res.status(404).json({ error: "Course not found" });
        return;
      }

      const lessonType = parsed.data.type;

      const createdLesson = await db.$transaction(async (tx) => {
        const currentLessons = await tx.lesson.findMany({
          where: { courseId: existing.id },
          orderBy: { orderNo: "asc" },
          select: LESSON_SELECT,
        });
        const maxOrder = currentLessons.reduce(
          (max, item) => (item.orderNo > max ? item.orderNo : max),
          0,
        );
        const nextOrderNo = maxOrder + 1;
        const title = parsed.data.title ?? `Lesson ${nextOrderNo}`;
        const initialContent =
          lessonType === "slides"
            ? createDefaultSlidesContent("Slide 1")
            : {
                title,
                blocks: [],
              };

        const lesson = await tx.lesson.create({
          data: {
            courseId: existing.id,
            title,
            type: lessonType,
            orderNo: nextOrderNo,
            content: initialContent,
          },
          select: LESSON_SELECT,
        });

        await tx.course.update({
          where: { id: existing.id },
          data: { updatedAt: new Date() },
        });

        return toLessonSummary(lesson);
      });

      res.status(201).json({ lesson: createdLesson });
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/courses/:id/lessons/order", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const parsed = reorderLessonsBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(formatZodError(parsed.error, "Invalid lesson order payload."));
        return;
      }

      const existing = await findOwnedCourse(db, req.params.id, auth.user.id);
      if (!existing) {
        res.status(404).json({ error: "Course not found" });
        return;
      }

      const existingIds = new Set(existing.lessons.map((l) => l.id));
      const requestedIds = parsed.data.lessonIds;
      const requestedSet = new Set(requestedIds);

      const isExactMatch =
        requestedIds.length === existingIds.size &&
        requestedSet.size === existingIds.size &&
        requestedIds.every((id) => existingIds.has(id));

      if (!isExactMatch) {
        res.status(400).json({
          error: "Lesson order must include every lesson in the course exactly once.",
          fields: {
            lessonIds: "Lesson order must include every lesson in the course exactly once.",
          },
        });
        return;
      }

      const lessons = await db.$transaction(async (tx) => {
        const renumbered = await renumberLessonsInTx(tx, requestedIds);
        await tx.course.update({
          where: { id: existing.id },
          data: { updatedAt: new Date() },
        });
        return renumbered.map(toLessonSummary);
      });

      res.status(200).json({ lessons });
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/lessons/:id", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const parsed = patchLessonBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(formatZodError(parsed.error, "Please check the lesson details."));
        return;
      }

      const lessonId = req.params.id;
      if (!lessonId || lessonId.length > 36) {
        res.status(404).json({ error: "Lesson not found" });
        return;
      }

      const existing = await db.lesson.findFirst({
        where: { id: lessonId },
        include: {
          course: {
            select: { id: true, ownerId: true },
          },
        },
      });

      if (!existing || existing.course.ownerId !== auth.user.id) {
        res.status(404).json({ error: "Lesson not found" });
        return;
      }

      const updatedLesson = await db.$transaction(async (tx) => {
        const updated = await tx.lesson.update({
          where: { id: existing.id },
          data: {
            ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
            ...(parsed.data.authorNotes !== undefined
              ? { authorNotes: parsed.data.authorNotes }
              : {}),
            ...(parsed.data.hidden !== undefined ? { hidden: parsed.data.hidden } : {}),
            ...(parsed.data.nextButton !== undefined ? { nextButton: parsed.data.nextButton } : {}),
          },
          select: LESSON_SELECT,
        });

        await tx.course.update({
          where: { id: existing.courseId },
          data: { updatedAt: new Date() },
        });

        return toLessonSummary(updated);
      });

      res.status(200).json({ lesson: updatedLesson });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/lessons/:id", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const lessonId = req.params.id;
      if (!lessonId || lessonId.length > 36) {
        res.status(404).json({ error: "Lesson not found" });
        return;
      }

      const existing = await db.lesson.findFirst({
        where: { id: lessonId },
        include: {
          course: {
            select: { id: true, ownerId: true },
          },
        },
      });

      if (!existing || existing.course.ownerId !== auth.user.id) {
        res.status(404).json({ error: "Lesson not found" });
        return;
      }

      const remainingLessons = await db.$transaction(async (tx) => {
        await tx.lesson.delete({
          where: { id: existing.id },
        });

        const remaining = await tx.lesson.findMany({
          where: { courseId: existing.courseId },
          orderBy: { orderNo: "asc" },
          select: LESSON_SELECT,
        });

        const renumbered = await renumberLessonsInTx(
          tx,
          remaining.map((item) => item.id),
        );

        await tx.course.update({
          where: { id: existing.courseId },
          data: { updatedAt: new Date() },
        });

        return renumbered.map(toLessonSummary);
      });

      res.status(200).json({ lessons: remainingLessons });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/courses/:id/lessons/:lessonId", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const courseId = req.params.id;
      const lessonId = req.params.lessonId;
      if (!courseId || courseId.length > 36 || !lessonId || lessonId.length > 36) {
        res.status(404).json({ error: "Lesson not found" });
        return;
      }

      const existing = await db.lesson.findFirst({
        where: { id: lessonId, courseId },
        include: {
          course: {
            select: { id: true, ownerId: true },
          },
        },
      });

      if (!existing || existing.course.ownerId !== auth.user.id) {
        res.status(404).json({ error: "Lesson not found" });
        return;
      }

      const content = normalizeStoredContent(existing.type, existing.content, existing.title);

      res.status(200).json({
        lesson: {
          ...toLessonSummary(existing),
          content,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/lessons/:id/content", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const lessonId = req.params.id;
      if (!lessonId || lessonId.length > 36) {
        res.status(404).json({ error: "Lesson not found" });
        return;
      }

      const rawBody = req.body as Record<string, unknown> | null | undefined;
      const rawContent = rawBody && typeof rawBody === "object" ? rawBody.content : undefined;
      if (typeof rawContent !== "object" || rawContent === null || Array.isArray(rawContent)) {
        res.status(400).json({
          error: "Lesson content is required.",
          fields: { content: "Lesson content is required." },
        });
        return;
      }

      const existing = await db.lesson.findFirst({
        where: { id: lessonId },
        include: {
          course: {
            select: { id: true, ownerId: true },
          },
        },
      });

      if (!existing || existing.course.ownerId !== auth.user.id) {
        res.status(404).json({ error: "Lesson not found" });
        return;
      }

      let validatedContent: LessonContent | SlidesLessonContent;
      if (existing.type === "slides") {
        const parsedSlides = slidesLessonContentSchema.safeParse(rawContent);
        if (!parsedSlides.success) {
          res.status(400).json(formatSlidesValidationError(parsedSlides.error, rawContent));
          return;
        }
        const slideMediaRefs = extractSlidesMediaReferences(parsedSlides.data);
        if (slideMediaRefs.length > 0) {
          const mediaIds = Array.from(new Set(slideMediaRefs.map((ref) => ref.mediaId)));
          const ownedMediaRows = await db.media.findMany({
            where: {
              id: { in: mediaIds },
              ownerId: auth.user.id,
            },
          });
          const mediaById = new Map(
            ownedMediaRows.map((row) => [row.id, { id: row.id, kind: row.kind }]),
          );
          const mediaValidation = validateSlidesMediaReferences(parsedSlides.data, mediaById);
          if (!mediaValidation.ok) {
            res.status(400).json({
              error: mediaValidation.error,
              fields: mediaValidation.fields,
            });
            return;
          }
        }
        validatedContent = parsedSlides.data;
      } else {
        const parsedBlocks = lessonContentSchema.safeParse(rawContent);
        if (!parsedBlocks.success) {
          res.status(400).json(formatLessonContentValidationError(parsedBlocks.error, rawContent));
          return;
        }
        const mediaRefs = extractContentMediaReferences(parsedBlocks.data);
        if (mediaRefs.length > 0) {
          const mediaIds = Array.from(new Set(mediaRefs.map((ref) => ref.mediaId)));
          const ownedMediaRows = await db.media.findMany({
            where: {
              id: { in: mediaIds },
              ownerId: auth.user.id,
            },
          });
          const mediaById = new Map(
            ownedMediaRows.map((row) => [row.id, { id: row.id, kind: row.kind }]),
          );
          const mediaValidation = validateLessonContentMediaReferences(
            parsedBlocks.data,
            mediaById,
          );
          if (!mediaValidation.ok) {
            res.status(400).json({
              error: mediaValidation.error,
              fields: mediaValidation.fields,
            });
            return;
          }
        }
        validatedContent = parsedBlocks.data;
      }

      const updatedLesson = await db.$transaction(async (tx) => {
        const updated = await tx.lesson.update({
          where: { id: existing.id },
          data: {
            content: validatedContent,
          },
          select: LESSON_SELECT,
        });

        await tx.course.update({
          where: { id: existing.courseId },
          data: { updatedAt: new Date() },
        });

        return {
          ...toLessonSummary(updated),
          content: validatedContent,
        };
      });

      res.status(200).json({ lesson: updatedLesson });
    } catch (error) {
      next(error);
    }
  });
}
