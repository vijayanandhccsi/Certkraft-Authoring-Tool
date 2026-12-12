import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDefaultBlock } from "@certkraft/blocks";
import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { SESSION_COOKIE_NAME } from "../auth/crypto.js";
import type { UserRecord } from "../auth/types.js";
import {
  checkFfprobeAvailable,
  probeMediaDurationWithFfprobe,
  resetFfprobeCacheForTest,
} from "../media/ffprobe.js";
import { runMediaBackfill, type BackfillMediaRow } from "../scripts/media-backfill.js";
import { buildCoursesFixture, createMockDb, createTestUsers, loginAs } from "../test/mock-db.js";

describe("Media router", () => {
  let validUser: UserRecord;
  let otherUser: UserRecord;
  const tempDirs: string[] = [];

  beforeAll(async () => {
    ({ validUser, otherUser } = await createTestUsers());
  });

  function makeTempUploadDir(): string {
    const dir = mkdtempSync(join(tmpdir(), "ck-media-test-"));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    delete process.env.MEDIA_MAX_IMAGE_MB;
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  function buildSamplePng(): Buffer {
    const buf = Buffer.alloc(32, 0);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
    buf.writeUInt32BE(13, 8);
    buf.write("IHDR", 12, "ascii");
    buf.writeUInt32BE(640, 16);
    buf.writeUInt32BE(480, 20);
    return buf;
  }

  function buildSampleJpg(): Buffer {
    return Buffer.from([
      0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0xe0, 0x02, 0x80, 0x03, 0x01, 0x11, 0x00,
      0xff, 0xd9,
    ]);
  }

  function buildSampleGif(): Buffer {
    const buf = Buffer.alloc(14, 0);
    buf.write("GIF89a", 0, "ascii");
    buf.writeUInt16LE(320, 6);
    buf.writeUInt16LE(240, 8);
    return buf;
  }

  function buildSampleWebp(): Buffer {
    const buf = Buffer.alloc(32, 0);
    buf.write("RIFF", 0, "ascii");
    buf.writeUInt32LE(24, 4);
    buf.write("WEBP", 8, "ascii");
    buf.write("VP8 ", 12, "ascii");
    buf.writeUInt16LE(800, 26);
    buf.writeUInt16LE(600, 28);
    return buf;
  }

  function buildSampleMp4(): Buffer {
    const buf = Buffer.alloc(24, 0);
    buf.writeUInt32BE(20, 0);
    buf.write("ftyp", 4, "ascii");
    buf.write("isom", 8, "ascii");
    buf.writeUInt32BE(512, 12);
    buf.write("isom", 16, "ascii");
    return buf;
  }

  function buildSampleM4a(): Buffer {
    const buf = Buffer.alloc(24, 0);
    buf.writeUInt32BE(20, 0);
    buf.write("ftyp", 4, "ascii");
    buf.write("M4A ", 8, "ascii");
    return buf;
  }

  function buildSampleWebm(): Buffer {
    const header = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84]);
    return Buffer.concat([header, Buffer.from("webm", "ascii")]);
  }

  function buildSampleMp3(): Buffer {
    return Buffer.from([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  }

  function buildSampleWav(): Buffer {
    const buf = Buffer.alloc(44, 0);
    buf.write("RIFF", 0, "ascii");
    buf.writeUInt32LE(36, 4);
    buf.write("WAVE", 8, "ascii");
    buf.write("fmt ", 12, "ascii");
    buf.writeUInt32LE(16, 16);
    buf.writeUInt16LE(1, 20);
    buf.writeUInt16LE(1, 22);
    buf.writeUInt32LE(8000, 24);
    buf.writeUInt32LE(16000, 28);
    buf.write("data", 36, "ascii");
    buf.writeUInt32LE(32000, 40);
    return buf;
  }

  function buildSampleOgg(): Buffer {
    return Buffer.from("OggS\x00\x02\x00\x00\x00\x00", "binary");
  }

  it("uploads all allowed media types and captures image dimensions", async () => {
    const { db } = createMockDb([validUser, otherUser]);
    const app = createApp(db, { uploadDir: makeTempUploadDir() });
    const token = await loginAs(app, validUser.email);

    const cases: Array<{ name: string; buf: Buffer; expectedKind: string }> = [
      { name: "shot.png", buf: buildSamplePng(), expectedKind: "image" },
      { name: "photo.jpg", buf: buildSampleJpg(), expectedKind: "image" },
      { name: "anim.gif", buf: buildSampleGif(), expectedKind: "image" },
      { name: "hero.webp", buf: buildSampleWebp(), expectedKind: "image" },
      { name: "clip.mp4", buf: buildSampleMp4(), expectedKind: "video" },
      { name: "clip.webm", buf: buildSampleWebm(), expectedKind: "video" },
      { name: "voice.mp3", buf: buildSampleMp3(), expectedKind: "audio" },
      { name: "cue.wav", buf: buildSampleWav(), expectedKind: "audio" },
      { name: "track.m4a", buf: buildSampleM4a(), expectedKind: "audio" },
      { name: "effect.ogg", buf: buildSampleOgg(), expectedKind: "audio" },
      {
        name: "captions.vtt",
        buf: Buffer.from("WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nHello\n"),
        expectedKind: "captions",
      },
    ];

    for (const item of cases) {
      const res = await request(app)
        .post("/api/media")
        .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
        .attach("file", item.buf, item.name);
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        media: { kind: item.expectedKind, originalName: item.name },
      });
    }

    const listImages = await request(app)
      .get("/api/media?kind=image&search=shot")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(listImages.status).toBe(200);
    expect((listImages.body as { media: Array<{ width: number; height: number }> }).media).toEqual([
      expect.objectContaining({ originalName: "shot.png", width: 640, height: 480 }),
    ]);

    const badQuery = await request(app)
      .get("/api/media?kind=executable")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(badQuery.status).toBe(400);
  });

  it("rejects missing, disguised, SVG, invalid VTT, and oversized files with 400", async () => {
    process.env.MEDIA_MAX_IMAGE_MB = "0.0001";
    const { db } = createMockDb([validUser]);
    const app = createApp(db, { uploadDir: makeTempUploadDir() });
    const token = await loginAs(app, validUser.email);

    const noFile = await request(app)
      .post("/api/media")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(noFile.status).toBe(400);

    const disguised = await request(app)
      .post("/api/media")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .attach("file", Buffer.from("not actually a png"), "fake.png");
    expect(disguised.status).toBe(400);

    const svgUpload = await request(app)
      .post("/api/media")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .attach("file", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), "icon.svg");
    expect(svgUpload.status).toBe(400);
    expect((svgUpload.body as { error: string }).error).toMatch(/SVG/i);

    const badVtt = await request(app)
      .post("/api/media")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .attach("file", Buffer.from("NOT WEBVTT HEADER"), "sub.vtt");
    expect(badVtt.status).toBe(400);

    const hugePng = Buffer.concat([buildSamplePng(), Buffer.alloc(200, 1)]);
    const tooLarge = await request(app)
      .post("/api/media")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .attach("file", hugePng, "big.png");
    expect(tooLarge.status).toBe(400);
  });

  it("enforces owner-only 404, PATCH validation, Range 206/416, and used-in 409 / force delete", async () => {
    const { db } = createMockDb([validUser, otherUser], buildCoursesFixture());
    const app = createApp(db, { uploadDir: makeTempUploadDir() });
    const ownerToken = await loginAs(app, validUser.email);
    const otherToken = await loginAs(app, otherUser.email);

    const uploadRes = await request(app)
      .post("/api/media")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${ownerToken}`)
      .attach("file", buildSampleMp4(), "demo.mp4");
    expect(uploadRes.status).toBe(201);
    const mediaId = (uploadRes.body as { media: { id: string } }).media.id;

    // PATCH validation & owner-only 404
    const badPatch = await request(app)
      .patch(`/api/media/${mediaId}`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${ownerToken}`)
      .send({});
    expect(badPatch.status).toBe(400);

    const otherPatch = await request(app)
      .patch(`/api/media/${mediaId}`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${otherToken}`)
      .send({ originalName: "Stolen.mp4" });
    expect(otherPatch.status).toBe(404);

    const goodPatch = await request(app)
      .patch(`/api/media/${mediaId}`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${ownerToken}`)
      .send({ originalName: "Walkthrough.mp4", altText: "Overview" });
    expect(goodPatch.status).toBe(200);
    expect(goodPatch.body).toMatchObject({
      media: { originalName: "Walkthrough.mp4", altText: "Overview" },
    });

    // Other user cannot stream or delete
    const otherStream = await request(app)
      .get(`/media/${mediaId}/file`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${otherToken}`);
    expect(otherStream.status).toBe(404);

    const unauthStream = await request(app).get(`/media/${mediaId}/file`);
    expect(unauthStream.status).toBe(401);

    const otherDelete = await request(app)
      .delete(`/api/media/${mediaId}`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${otherToken}`);
    expect(otherDelete.status).toBe(404);

    // Owner streams full, Range 206, and invalid Range 416
    const fullStream = await request(app)
      .get(`/media/${mediaId}/file`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${ownerToken}`);
    expect(fullStream.status).toBe(200);

    const rangeRes = await request(app)
      .get(`/media/${mediaId}/file`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${ownerToken}`)
      .set("Range", "bytes=0-7");
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers["cache-control"]).toBe("private");
    expect(rangeRes.headers["x-content-type-options"]).toBe("nosniff");
    expect(rangeRes.headers["content-range"]).toBe("bytes 0-7/24");

    const invalidRange = await request(app)
      .get(`/media/${mediaId}/file`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${ownerToken}`)
      .set("Range", "bytes=9999-10000");
    expect(invalidRange.status).toBe(416);

    // Attach to lesson & validate ownership
    const videoBlock = { ...createDefaultBlock("video"), mediaId };
    const badOwnerSave = await request(app)
      .put("/api/lessons/other-lesson/content")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${otherToken}`)
      .send({ content: { title: "Other Lesson", blocks: [videoBlock] } });
    expect(badOwnerSave.status).toBe(400);

    const goodSave = await request(app)
      .put("/api/lessons/l1/content")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${ownerToken}`)
      .send({ content: { title: "Intro", blocks: [videoBlock] } });
    expect(goodSave.status).toBe(200);

    const blockedDelete = await request(app)
      .delete(`/api/media/${mediaId}`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${ownerToken}`);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body).toMatchObject({
      usedIn: ["Recently Updated Without Open › Intro"],
    });

    const forcedDelete = await request(app)
      .delete(`/api/media/${mediaId}?force=true`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${ownerToken}`);
    expect(forcedDelete.status).toBe(200);
  });

  it("runMediaBackfill updates null durations when ffprobe exists and warns when missing", async () => {
    const storedRows: BackfillMediaRow[] = [
      {
        id: "m-1",
        ownerId: validUser.id,
        storedName: "clip.mp4",
        originalName: "clip.mp4",
        kind: "video",
        durationSec: null,
      },
      {
        id: "m-2",
        ownerId: validUser.id,
        storedName: "voice.mp3",
        originalName: "voice.mp3",
        kind: "audio",
        durationSec: null,
      },
    ];

    const backfillDb = {
      media: {
        findMany() {
          return Promise.resolve(storedRows.filter((row) => row.durationSec === null));
        },
        update({ where, data }: { where: { id: string }; data: { durationSec: number } }) {
          const target = storedRows.find((row) => row.id === where.id);
          if (target) {
            target.durationSec = data.durationSec;
          }
          return Promise.resolve(target);
        },
      },
    };

    const warnings: string[] = [];
    const skipped = await runMediaBackfill(backfillDb, {
      isFfprobeAvailable: () => false,
      warn: (msg) => warnings.push(msg),
      log: () => {},
    });
    expect(skipped.skippedMissingBinary).toBe(true);
    expect(warnings[0]).toMatch(/ffprobe is not installed/i);

    const completed = await runMediaBackfill(backfillDb, {
      uploadDir: "/tmp/mock-uploads",
      isFfprobeAvailable: () => true,
      probeDuration: (filePath) => Promise.resolve(filePath.endsWith("clip.mp4") ? 12.5 : 4.25),
      log: () => {},
      warn: () => {},
    });
    expect(completed).toEqual({ checked: 2, updated: 2, skippedMissingBinary: false });
    expect(storedRows.map((r) => r.durationSec)).toEqual([12.5, 4.25]);
  });

  it("probeMediaDurationWithFfprobe parses duration when ffprobe binary succeeds and returns null on bad output", async () => {
    const dir = makeTempUploadDir();
    const fakeFfprobe = join(dir, "fake-ffprobe.sh");
    writeFileSync(
      fakeFfprobe,
      '#!/bin/sh\nif [ "$1" = "-version" ]; then echo "ffprobe 6.0"; exit 0; fi\necho "14.236"\n',
      "utf8",
    );
    chmodSync(fakeFfprobe, 0o755);

    resetFfprobeCacheForTest();
    expect(checkFfprobeAvailable(fakeFfprobe)).toBe(true);
    const dur = await probeMediaDurationWithFfprobe("/tmp/dummy.mp4", fakeFfprobe);
    expect(dur).toBe(14.24);

    writeFileSync(
      fakeFfprobe,
      '#!/bin/sh\nif [ "$1" = "-version" ]; then echo "ffprobe 6.0"; exit 0; fi\necho "N/A"\n',
      "utf8",
    );
    const badDur = await probeMediaDurationWithFfprobe("/tmp/dummy.mp4", fakeFfprobe);
    expect(badDur).toBeNull();
    resetFfprobeCacheForTest();
  });
});
