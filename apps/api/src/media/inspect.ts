import { open } from "node:fs/promises";
import { extname, resolve } from "node:path";
import type { MediaKind } from "../auth/types.js";

export interface MediaUploadConfig {
  uploadDir: string;
  maxBytesByKind: Record<MediaKind, number>;
  maxAnyFileBytes: number;
}

export interface InspectedMedia {
  kind: MediaKind;
  mimeType: string;
  extension: string;
  width: number | null;
  height: number | null;
  durationSec: number | null;
}

function parsePositiveMb(raw: string | undefined, fallbackMb: number): number {
  const parsed = Number(raw);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.round(parsed * 1024 * 1024);
  }
  return fallbackMb * 1024 * 1024;
}

export function getMediaUploadConfig(uploadDirOverride?: string): MediaUploadConfig {
  const uploadDir = resolve(uploadDirOverride ?? process.env.UPLOAD_DIR ?? "./storage/uploads");
  const maxBytesByKind: Record<MediaKind, number> = {
    image: parsePositiveMb(process.env.MEDIA_MAX_IMAGE_MB, 10),
    video: parsePositiveMb(process.env.MEDIA_MAX_VIDEO_MB, 200),
    audio: parsePositiveMb(process.env.MEDIA_MAX_AUDIO_MB, 50),
    captions: parsePositiveMb(process.env.MEDIA_MAX_CAPTIONS_MB, 1),
  };

  return {
    uploadDir,
    maxBytesByKind,
    maxAnyFileBytes: Math.max(
      maxBytesByKind.image,
      maxBytesByKind.video,
      maxBytesByKind.audio,
      maxBytesByKind.captions,
    ),
  };
}

function formatLimitLabel(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1 && Number.isInteger(mb)) {
    return `${mb} MB`;
  }
  if (mb >= 1) {
    return `${mb.toFixed(1)} MB`;
  }
  return `${Math.round(bytes / 1024)} KB`;
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) {
    return null;
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width <= 0 || height <= 0) {
    return null;
  }
  return { width, height };
}

function parseGifDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 10) {
    return null;
  }
  const width = buf.readUInt16LE(6);
  const height = buf.readUInt16LE(8);
  return width > 0 && height > 0 ? { width, height } : null;
}

function parseJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1];
    if (marker === undefined) {
      break;
    }
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (offset + 4 > buf.length) {
      break;
    }
    const segmentLength = buf.readUInt16BE(offset + 2);
    if (segmentLength < 2) {
      break;
    }
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && offset + 9 <= buf.length) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return width > 0 && height > 0 ? { width, height } : null;
    }
    offset += 2 + segmentLength;
  }
  return null;
}

function parseWebpDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30) {
    return null;
  }
  const chunkId = buf.toString("ascii", 12, 16);
  if (chunkId === "VP8 " && buf.length >= 30) {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (chunkId === "VP8L" && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (chunkId === "VP8X" && buf.length >= 30) {
    const width = 1 + (buf[24]! | (buf[25]! << 8) | (buf[26]! << 16));
    const height = 1 + (buf[27]! | (buf[28]! << 8) | (buf[29]! << 16));
    return width > 0 && height > 0 ? { width, height } : null;
  }
  return null;
}

function parseWavDuration(buf: Buffer): number | null {
  if (buf.length < 44) {
    return null;
  }
  let offset = 12;
  let byteRate = 0;
  let dataSize = 0;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString("ascii", offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === "fmt " && offset + 20 <= buf.length) {
      byteRate = buf.readUInt32LE(offset + 16);
    } else if (chunkId === "data") {
      dataSize = chunkSize;
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  if (byteRate > 0 && dataSize > 0) {
    return Math.round((dataSize / byteRate) * 100) / 100;
  }
  return null;
}

function parseIsoBmffMvhdDuration(buf: Buffer): number | null {
  let offset = 0;
  while (offset + 8 <= buf.length) {
    const boxSize = buf.readUInt32BE(offset);
    const boxType = buf.toString("ascii", offset + 4, offset + 8);
    if (boxSize < 8) {
      break;
    }
    if (boxType === "moov") {
      const moovEnd = Math.min(buf.length, offset + boxSize);
      let inner = offset + 8;
      while (inner + 8 <= moovEnd) {
        const innerSize = buf.readUInt32BE(inner);
        const innerType = buf.toString("ascii", inner + 4, inner + 8);
        if (innerSize < 8) {
          break;
        }
        if (innerType === "mvhd" && inner + 28 <= moovEnd) {
          const version = buf[inner + 8];
          if (version === 0 && inner + 28 <= moovEnd) {
            const timescale = buf.readUInt32BE(inner + 20);
            const duration = buf.readUInt32BE(inner + 24);
            if (timescale > 0) {
              return Math.round((duration / timescale) * 100) / 100;
            }
          } else if (version === 1 && inner + 40 <= moovEnd) {
            const timescale = buf.readUInt32BE(inner + 28);
            const duration = Number(buf.readBigUInt64BE(inner + 32));
            if (timescale > 0) {
              return Math.round((duration / timescale) * 100) / 100;
            }
          }
          return null;
        }
        inner += innerSize;
      }
      return null;
    }
    offset += boxSize;
  }
  return null;
}

function isSvgOrXmlLike(buf: Buffer): boolean {
  const sample = buf.toString("utf8", 0, Math.min(buf.length, 512)).trimStart().toLowerCase();
  return sample.startsWith("<svg") || (sample.startsWith("<?xml") && sample.includes("<svg"));
}

function isMp3Header(buf: Buffer): boolean {
  if (buf.length >= 3 && buf.toString("ascii", 0, 3) === "ID3") {
    return true;
  }
  if (buf.length >= 2 && buf[0] === 0xff && (buf[1]! & 0xe0) === 0xe0) {
    const versionBits = (buf[1]! >> 3) & 0x03;
    const layerBits = (buf[1]! >> 1) & 0x03;
    return versionBits !== 0x01 && layerBits !== 0x00;
  }
  return false;
}

export async function inspectUploadedMediaFile(
  filePath: string,
  sizeBytes: number,
  originalName: string,
  config: MediaUploadConfig,
): Promise<{ ok: true; media: InspectedMedia } | { ok: false; error: string }> {
  if (sizeBytes <= 0) {
    return { ok: false, error: "Uploaded file is empty." };
  }

  const readSize = Math.min(sizeBytes, 1024 * 1024);
  const handle = await open(filePath, "r");
  const head = Buffer.alloc(readSize);
  try {
    await handle.read(head, 0, readSize, 0);
  } finally {
    await handle.close();
  }

  const lowerExt = extname(originalName).toLowerCase();
  if (lowerExt === ".svg" || isSvgOrXmlLike(head)) {
    return { ok: false, error: "SVG files are not allowed for security reasons." };
  }

  let detected: InspectedMedia | null = null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    head.length >= 8 &&
    head[0] === 0x89 &&
    head[1] === 0x50 &&
    head[2] === 0x4e &&
    head[3] === 0x47 &&
    head[4] === 0x0d &&
    head[5] === 0x0a &&
    head[6] === 0x1a &&
    head[7] === 0x0a
  ) {
    const dims = parsePngDimensions(head);
    detected = {
      kind: "image",
      mimeType: "image/png",
      extension: "png",
      width: dims?.width ?? null,
      height: dims?.height ?? null,
      durationSec: null,
    };
  } else if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) {
    const dims = parseJpegDimensions(head);
    detected = {
      kind: "image",
      mimeType: "image/jpeg",
      extension: "jpg",
      width: dims?.width ?? null,
      height: dims?.height ?? null,
      durationSec: null,
    };
  } else if (
    head.length >= 6 &&
    (head.toString("ascii", 0, 6) === "GIF87a" || head.toString("ascii", 0, 6) === "GIF89a")
  ) {
    const dims = parseGifDimensions(head);
    detected = {
      kind: "image",
      mimeType: "image/gif",
      extension: "gif",
      width: dims?.width ?? null,
      height: dims?.height ?? null,
      durationSec: null,
    };
  } else if (
    head.length >= 12 &&
    head.toString("ascii", 0, 4) === "RIFF" &&
    head.toString("ascii", 8, 12) === "WEBP"
  ) {
    const dims = parseWebpDimensions(head);
    detected = {
      kind: "image",
      mimeType: "image/webp",
      extension: "webp",
      width: dims?.width ?? null,
      height: dims?.height ?? null,
      durationSec: null,
    };
  } else if (
    head.length >= 12 &&
    head.toString("ascii", 0, 4) === "RIFF" &&
    head.toString("ascii", 8, 12) === "WAVE"
  ) {
    detected = {
      kind: "audio",
      mimeType: "audio/wav",
      extension: "wav",
      width: null,
      height: null,
      durationSec: parseWavDuration(head),
    };
  } else if (head.length >= 4 && head.toString("ascii", 0, 4) === "OggS") {
    detected = {
      kind: "audio",
      mimeType: "audio/ogg",
      extension: "ogg",
      width: null,
      height: null,
      durationSec: null,
    };
  } else if (
    head.length >= 4 &&
    head[0] === 0x1a &&
    head[1] === 0x45 &&
    head[2] === 0xdf &&
    head[3] === 0xa3
  ) {
    const ebmlSlice = head.toString("ascii", 0, Math.min(head.length, 512)).toLowerCase();
    if (ebmlSlice.includes("webm")) {
      detected = {
        kind: "video",
        mimeType: "video/webm",
        extension: "webm",
        width: null,
        height: null,
        durationSec: null,
      };
    }
  } else if (head.length >= 12 && head.toString("ascii", 4, 8) === "ftyp") {
    const majorBrand = head.toString("ascii", 8, 12);
    const boxSize = Math.min(head.length, head.readUInt32BE(0));
    const brandsText = head.toString("ascii", 8, Math.max(12, boxSize));
    const isM4a =
      majorBrand === "M4A " ||
      majorBrand === "M4B " ||
      (lowerExt === ".m4a" && brandsText.includes("M4A "));
    const durationSec = parseIsoBmffMvhdDuration(head);
    detected = isM4a
      ? {
          kind: "audio",
          mimeType: "audio/mp4",
          extension: "m4a",
          width: null,
          height: null,
          durationSec,
        }
      : {
          kind: "video",
          mimeType: "video/mp4",
          extension: "mp4",
          width: null,
          height: null,
          durationSec,
        };
  } else if (isMp3Header(head)) {
    detected = {
      kind: "audio",
      mimeType: "audio/mpeg",
      extension: "mp3",
      width: null,
      height: null,
      durationSec: null,
    };
  } else if (lowerExt === ".vtt") {
    if (head.includes(0x00)) {
      return { ok: false, error: "Caption files must be plain UTF-8 text." };
    }
    const text = head.toString("utf8").replace(/^\uFEFF/, "");
    const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
    const isValidHeader =
      firstLine === "WEBVTT" || firstLine.startsWith("WEBVTT ") || firstLine.startsWith("WEBVTT\t");
    if (!isValidHeader) {
      return {
        ok: false,
        error: "Invalid caption file: WebVTT (.vtt) files must begin with WEBVTT.",
      };
    }
    if (text.toLowerCase().includes("<script")) {
      return { ok: false, error: "Caption files cannot contain script tags." };
    }
    detected = {
      kind: "captions",
      mimeType: "text/vtt; charset=utf-8",
      extension: "vtt",
      width: null,
      height: null,
      durationSec: null,
    };
  }

  if (!detected) {
    return {
      ok: false,
      error:
        "Unsupported or invalid file format. Allowed: PNG, JPG, WebP, GIF, MP4, WebM, MP3, WAV, M4A, OGG, or VTT captions.",
    };
  }

  const limit = config.maxBytesByKind[detected.kind];
  if (sizeBytes > limit) {
    const labelMap: Record<MediaKind, string> = {
      image: "Image",
      video: "Video",
      audio: "Audio",
      captions: "Caption (.vtt)",
    };
    return {
      ok: false,
      error: `${labelMap[detected.kind]} files must be ${formatLimitLabel(limit)} or smaller.`,
    };
  }

  return { ok: true, media: detected };
}
