import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { checkFfprobeAvailable, probeMediaDurationWithFfprobe } from "../media/ffprobe.js";
import { getMediaUploadConfig } from "../media/inspect.js";

export interface BackfillMediaRow {
  id: string;
  ownerId: string;
  storedName: string;
  originalName: string;
  kind: "image" | "video" | "audio" | "captions";
  durationSec: number | null;
}

export interface BackfillDatabaseClient {
  media: {
    findMany(args: {
      where: {
        kind: { in: Array<"video" | "audio"> };
        durationSec: null;
      };
    }): Promise<BackfillMediaRow[]>;
    update(args: { where: { id: string }; data: { durationSec: number } }): Promise<unknown>;
  };
}

export interface RunMediaBackfillOptions {
  uploadDir?: string;
  isFfprobeAvailable?: () => boolean;
  probeDuration?: (filePath: string) => Promise<number | null>;
  log?: (message: string) => void;
  warn?: (message: string) => void;
}

export async function runMediaBackfill(
  db: BackfillDatabaseClient,
  options: RunMediaBackfillOptions = {},
): Promise<{ checked: number; updated: number; skippedMissingBinary: boolean }> {
  const log = options.log ?? ((msg: string) => console.log(msg));
  const warn = options.warn ?? ((msg: string) => console.warn(msg));
  const isAvailable = options.isFfprobeAvailable ?? (() => checkFfprobeAvailable());
  const probeDuration =
    options.probeDuration ?? ((filePath: string) => probeMediaDurationWithFfprobe(filePath));

  if (!isAvailable()) {
    warn(
      "ffprobe is not installed; skipping duration backfill. Install with: sudo apt install ffmpeg",
    );
    return { checked: 0, updated: 0, skippedMissingBinary: true };
  }

  const config = getMediaUploadConfig(options.uploadDir);
  const rows = await db.media.findMany({
    where: {
      kind: { in: ["video", "audio"] },
      durationSec: null,
    },
  });

  let updated = 0;
  for (const row of rows) {
    const filePath = join(config.uploadDir, row.ownerId, row.storedName);
    const durationSec = await probeDuration(filePath);
    if (durationSec !== null) {
      await db.media.update({
        where: { id: row.id },
        data: { durationSec },
      });
      updated += 1;
      log(`Updated ${row.originalName} (${row.id}): ${durationSec}s`);
    }
  }

  log(`Backfill complete: updated ${updated} of ${rows.length} media item(s).`);
  return { checked: rows.length, updated, skippedMissingBinary: false };
}

const isCliEntry = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCliEntry) {
  const currentDir = dirname(fileURLToPath(import.meta.url));
  dotenv.config({ path: resolve(currentDir, "../../../../.env") });

  const prisma = new PrismaClient();
  void runMediaBackfill(prisma)
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (error: unknown) => {
      console.error("Media backfill failed:", error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
