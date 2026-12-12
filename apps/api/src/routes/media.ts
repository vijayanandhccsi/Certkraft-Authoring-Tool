import { randomUUID } from "node:crypto";
import { createReadStream, mkdirSync } from "node:fs";
import { copyFile, mkdir, rename, stat, unlink } from "node:fs/promises";
import { basename, join } from "node:path";
import type { Express, Request, Response } from "express";
import multer from "multer";
import { collectContentMediaIds } from "@certkraft/blocks";
import { collectSlidesMediaIds } from "@certkraft/slides";
import { getRequestAuth } from "../auth/middleware.js";
import type { DatabaseClient, MediaRecord } from "../auth/types.js";
import { listMediaQuerySchema, patchMediaBodySchema, type MediaSummary } from "../schemas/media.js";
import { formatZodError } from "../schemas/validation.js";
import { probeMediaDurationWithFfprobe } from "../media/ffprobe.js";
import { inspectUploadedMediaFile, type MediaUploadConfig } from "../media/inspect.js";

function toMediaSummary(row: MediaRecord): MediaSummary {
  return {
    id: row.id,
    kind: row.kind,
    originalName: row.originalName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    durationSec: row.durationSec,
    altText: row.altText,
    createdAt: row.createdAt.toISOString(),
    url: `/media/${row.id}/file`,
  };
}

async function safeUnlink(filePath: string): Promise<void> {
  try {
    await unlink(filePath);
  } catch {
    // Ignore missing file on cleanup
  }
}

async function moveFile(source: string, dest: string): Promise<void> {
  try {
    await rename(source, dest);
  } catch {
    await copyFile(source, dest);
    await safeUnlink(source);
  }
}

function parseByteRange(
  rangeHeader: string,
  totalSize: number,
): { start: number; end: number } | null {
  if (!rangeHeader.startsWith("bytes=")) {
    return null;
  }
  const spec = rangeHeader.slice("bytes=".length).split(",")[0]?.trim() ?? "";
  const dashIdx = spec.indexOf("-");
  if (dashIdx < 0) {
    return null;
  }

  const startPart = spec.slice(0, dashIdx).trim();
  const endPart = spec.slice(dashIdx + 1).trim();

  if (startPart === "") {
    const suffixLength = Number(endPart);
    if (!Number.isInteger(suffixLength) || suffixLength <= 0) {
      return null;
    }
    const start = Math.max(0, totalSize - suffixLength);
    return { start, end: totalSize - 1 };
  }

  const start = Number(startPart);
  if (!Number.isInteger(start) || start < 0 || start >= totalSize) {
    return null;
  }

  if (endPart === "") {
    return { start, end: totalSize - 1 };
  }

  const requestedEnd = Number(endPart);
  if (!Number.isInteger(requestedEnd) || requestedEnd < start) {
    return null;
  }
  return { start, end: Math.min(requestedEnd, totalSize - 1) };
}

export function registerMediaRoutes(
  app: Express,
  db: DatabaseClient,
  config: MediaUploadConfig,
): void {
  const tempDir = join(config.uploadDir, ".tmp");
  mkdirSync(tempDir, { recursive: true });

  const upload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => {
        mkdirSync(tempDir, { recursive: true });
        cb(null, tempDir);
      },
      filename: (_req, _file, cb) => {
        cb(null, `${randomUUID()}.upload`);
      },
    }),
    limits: {
      fileSize: config.maxAnyFileBytes,
      files: 1,
    },
  });

  app.post("/api/media", (req: Request, res: Response, next) => {
    const auth = getRequestAuth(req);
    if (!auth) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    upload.single("file")(req, res, (err: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === "LIMIT_FILE_SIZE") {
            const maxMb = Math.round(config.maxAnyFileBytes / (1024 * 1024));
            res.status(400).json({ error: `File exceeds the maximum upload limit (${maxMb} MB).` });
            return;
          }
          res.status(400).json({ error: err.message });
          return;
        }
        next(err);
        return;
      }

      void (async () => {
        const uploaded = req.file;
        if (!uploaded) {
          res.status(400).json({ error: 'Select a file to upload in the "file" field.' });
          return;
        }

        const safeOriginalName = basename(uploaded.originalname || "upload").slice(0, 255);
        try {
          const inspected = await inspectUploadedMediaFile(
            uploaded.path,
            uploaded.size,
            safeOriginalName,
            config,
          );
          if (!inspected.ok) {
            await safeUnlink(uploaded.path);
            res.status(400).json({ error: inspected.error });
            return;
          }

          const storedName = `${randomUUID()}.${inspected.media.extension}`;
          const userDir = join(config.uploadDir, auth.user.id);
          await mkdir(userDir, { recursive: true });
          const finalPath = join(userDir, storedName);
          await moveFile(uploaded.path, finalPath);

          const isTimeBased = inspected.media.kind === "video" || inspected.media.kind === "audio";
          const probedDuration = isTimeBased
            ? await probeMediaDurationWithFfprobe(finalPath)
            : null;
          const durationSec = probedDuration ?? inspected.media.durationSec;

          const created = await db.media.create({
            data: {
              ownerId: auth.user.id,
              kind: inspected.media.kind,
              originalName: safeOriginalName,
              storedName,
              mimeType: inspected.media.mimeType,
              sizeBytes: uploaded.size,
              width: inspected.media.width,
              height: inspected.media.height,
              durationSec,
              altText: null,
            },
          });

          res.status(201).json({ media: toMediaSummary(created) });
        } catch (innerErr) {
          await safeUnlink(uploaded.path);
          next(innerErr);
        }
      })();
    });
  });

  app.get("/api/media", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const parsed = listMediaQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json(formatZodError(parsed.error, "Invalid media query parameters."));
        return;
      }

      const search = parsed.data.search;
      const rows = await db.media.findMany({
        where: {
          ownerId: auth.user.id,
          ...(parsed.data.kind ? { kind: parsed.data.kind } : {}),
          ...(search ? { originalName: { contains: search } } : {}),
        },
        orderBy: { createdAt: "desc" },
      });

      const sorted = [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      res.status(200).json({ media: sorted.map(toMediaSummary) });
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/media/:id", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const mediaId = req.params.id;
      if (!mediaId || mediaId.length > 36) {
        res.status(404).json({ error: "Media item not found" });
        return;
      }

      const parsed = patchMediaBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(formatZodError(parsed.error, "Please check the media details."));
        return;
      }

      const existing = await db.media.findFirst({
        where: { id: mediaId, ownerId: auth.user.id },
      });
      if (!existing) {
        res.status(404).json({ error: "Media item not found" });
        return;
      }

      const normalizedAlt =
        parsed.data.altText === undefined
          ? undefined
          : parsed.data.altText === null || parsed.data.altText.length === 0
            ? null
            : parsed.data.altText;

      const updated = await db.media.update({
        where: { id: existing.id },
        data: {
          ...(normalizedAlt !== undefined ? { altText: normalizedAlt } : {}),
          ...(parsed.data.originalName !== undefined
            ? { originalName: parsed.data.originalName }
            : {}),
        },
      });

      res.status(200).json({ media: toMediaSummary(updated) });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/media/:id", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const mediaId = req.params.id;
      if (!mediaId || mediaId.length > 36) {
        res.status(404).json({ error: "Media item not found" });
        return;
      }

      const existing = await db.media.findFirst({
        where: { id: mediaId, ownerId: auth.user.id },
      });
      if (!existing) {
        res.status(404).json({ error: "Media item not found" });
        return;
      }

      const force = req.query.force === "true";
      if (!force) {
        const lessons = await db.lesson.findMany({
          where: {
            course: {
              ownerId: auth.user.id,
            },
          },
          select: {
            id: true,
            title: true,
            content: true,
            course: {
              select: {
                id: true,
                title: true,
              },
            },
          },
        });

        const usages = lessons
          .filter(
            (lesson) =>
              collectContentMediaIds(lesson.content).has(existing.id) ||
              collectSlidesMediaIds(lesson.content).has(existing.id),
          )
          .map((lesson) => ({
            courseId: lesson.course.id,
            courseTitle: lesson.course.title,
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            label: `${lesson.course.title} › ${lesson.title}`,
          }));

        if (usages.length > 0) {
          const usedIn = usages.map((item) => item.label);
          res.status(409).json({
            error: `Used in: ${usedIn.join(", ")}`,
            usedIn,
            usages,
          });
          return;
        }
      }

      await db.media.delete({ where: { id: existing.id } });
      await safeUnlink(join(config.uploadDir, auth.user.id, existing.storedName));

      res.status(200).json({ ok: true, deletedId: existing.id });
    } catch (error) {
      next(error);
    }
  });

  app.get("/media/:id/file", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (!auth) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const mediaId = req.params.id;
      if (!mediaId || mediaId.length > 36) {
        res.status(404).json({ error: "Media file not found" });
        return;
      }

      const existing = await db.media.findFirst({
        where: { id: mediaId, ownerId: auth.user.id },
      });
      if (!existing) {
        res.status(404).json({ error: "Media file not found" });
        return;
      }

      const filePath = join(config.uploadDir, auth.user.id, existing.storedName);
      let fileStats;
      try {
        fileStats = await stat(filePath);
      } catch {
        res.status(404).json({ error: "Media file not found" });
        return;
      }

      const totalSize = fileStats.size;
      res.setHeader("Content-Type", existing.mimeType);
      res.setHeader("Cache-Control", "private");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Accept-Ranges", "bytes");

      const rangeHeader = req.headers.range;
      if (rangeHeader) {
        const range = parseByteRange(rangeHeader, totalSize);
        if (!range) {
          res.status(416);
          res.setHeader("Content-Range", `bytes */${totalSize}`);
          res.end();
          return;
        }

        res.status(206);
        res.setHeader("Content-Range", `bytes ${range.start}-${range.end}/${totalSize}`);
        res.setHeader("Content-Length", String(range.end - range.start + 1));
        const stream = createReadStream(filePath, { start: range.start, end: range.end });
        stream.on("error", next);
        stream.pipe(res);
        return;
      }

      res.status(200);
      res.setHeader("Content-Length", String(totalSize));
      const stream = createReadStream(filePath);
      stream.on("error", next);
      stream.pipe(res);
    } catch (error) {
      next(error);
    }
  });
}
