import type { MediaKindType } from "@certkraft/blocks";

export interface MediaItem {
  id: string;
  kind: MediaKindType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  altText: string | null;
  createdAt: string;
  url: string;
}

export interface MediaDeleteConflict {
  error: string;
  usedIn: string[];
}

export function isMediaItem(value: unknown): value is MediaItem {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    (obj.kind === "image" ||
      obj.kind === "video" ||
      obj.kind === "audio" ||
      obj.kind === "captions") &&
    typeof obj.originalName === "string" &&
    typeof obj.mimeType === "string" &&
    typeof obj.sizeBytes === "number" &&
    typeof obj.createdAt === "string" &&
    typeof obj.url === "string"
  );
}

export function isMediaListResponse(value: unknown): value is { media: MediaItem[] } {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return Array.isArray(obj.media) && obj.media.every(isMediaItem);
}

export function isSingleMediaResponse(value: unknown): value is { media: MediaItem } {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return isMediaItem(obj.media);
}

export function isMediaDeleteConflict(value: unknown): value is MediaDeleteConflict {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.error === "string" &&
    Array.isArray(obj.usedIn) &&
    obj.usedIn.every((item) => typeof item === "string")
  );
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function formatDuration(durationSec: number | null): string | null {
  if (durationSec === null || !Number.isFinite(durationSec) || durationSec < 0) {
    return null;
  }
  const totalSeconds = Math.round(durationSec);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function uploadMediaFile(
  file: File,
  onProgress: (percent: number) => void,
): Promise<MediaItem> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media");
    xhr.withCredentials = true;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(xhr.responseText) as unknown;
      } catch {
        parsed = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && isSingleMediaResponse(parsed)) {
        onProgress(100);
        resolve(parsed.media);
        return;
      }

      const errorMessage =
        parsed &&
        typeof parsed === "object" &&
        "error" in parsed &&
        typeof (parsed as { error?: unknown }).error === "string"
          ? (parsed as { error: string }).error
          : `Upload failed (${xhr.status}).`;
      reject(new Error(errorMessage));
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading file."));
    };

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  });
}
