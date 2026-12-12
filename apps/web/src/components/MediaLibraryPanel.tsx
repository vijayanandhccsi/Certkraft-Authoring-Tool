import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Captions,
  Check,
  Image as ImageIcon,
  Pencil,
  Search,
  Trash2,
  Upload,
  Video as VideoIcon,
  Volume2,
  X,
} from "lucide-react";
import type { MediaKindType } from "@certkraft/blocks";
import {
  formatBytes,
  formatDuration,
  isMediaDeleteConflict,
  isMediaListResponse,
  isSingleMediaResponse,
  uploadMediaFile,
  type MediaItem,
} from "../lib/media-api";

type MediaFilterTab = "all" | "image" | "video" | "audio";

interface UploadEntry {
  localId: string;
  fileName: string;
  progress: number;
  status: "uploading" | "done" | "error";
  error?: string;
}

interface MediaLibraryPanelProps {
  mode: "library" | "picker";
  lockedKind?: MediaKindType;
  onPick?: (item: MediaItem) => void;
}

const FILTER_TABS: ReadonlyArray<{ id: MediaFilterTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "image", label: "Images" },
  { id: "video", label: "Video" },
  { id: "audio", label: "Audio" },
];

const ACCEPT_BY_KIND: Record<MediaKindType | "all", string> = {
  all: "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,audio/mpeg,audio/wav,audio/mp4,audio/ogg,.vtt,text/vtt",
  image: "image/png,image/jpeg,image/webp,image/gif",
  video: "video/mp4,video/webm",
  audio: "audio/mpeg,audio/wav,audio/mp4,audio/ogg,.mp3,.wav,.m4a,.ogg",
  captions: ".vtt,text/vtt",
};

export function MediaLibraryPanel({ mode, lockedKind, onPick }: MediaLibraryPanelProps) {
  const [filterTab, setFilterTab] = useState<MediaFilterTab>("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [isDragging, setIsDragging] = useState(false);
  const [uploads, setUploads] = useState<UploadEntry[]>([]);

  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editAltText, setEditAltText] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [deleteConflict, setDeleteConflict] = useState<{
    item: MediaItem;
    usedIn: string[];
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const effectiveKind: MediaKindType | null =
    mode === "picker" && lockedKind ? lockedKind : filterTab === "all" ? null : filterTab;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadMedia() {
      setIsLoading(true);
      setLoadError(null);
      try {
        const params = new URLSearchParams();
        if (effectiveKind) {
          params.set("kind", effectiveKind);
        }
        if (debouncedSearch.length > 0) {
          params.set("search", debouncedSearch);
        }
        const query = params.toString();
        const url = query ? `/api/media?${query}` : "/api/media";
        const response = await fetch(url, {
          credentials: "include",
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error("Could not load media library.");
        }
        const data: unknown = await response.json();
        if (!isMediaListResponse(data)) {
          throw new Error("Unexpected response from media library.");
        }
        if (!controller.signal.aborted) {
          setItems(data.media);
        }
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        setLoadError(err instanceof Error ? err.message : "Could not load media library.");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadMedia();
    return () => {
      controller.abort();
    };
  }, [effectiveKind, debouncedSearch, reloadNonce]);

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) {
        return;
      }

      const newEntries: UploadEntry[] = files.map((file, idx) => ({
        localId: `${Date.now()}-${idx}-${file.name}`,
        fileName: file.name,
        progress: 0,
        status: "uploading",
      }));

      setUploads((prev) => [...newEntries, ...prev]);

      await Promise.all(
        files.map(async (file, idx) => {
          const entry = newEntries[idx];
          if (!entry) {
            return;
          }
          try {
            const created = await uploadMediaFile(file, (percent) => {
              setUploads((prev) =>
                prev.map((u) => (u.localId === entry.localId ? { ...u, progress: percent } : u)),
              );
            });
            setUploads((prev) =>
              prev.map((u) =>
                u.localId === entry.localId ? { ...u, progress: 100, status: "done" } : u,
              ),
            );
            setItems((prev) => {
              if (effectiveKind && created.kind !== effectiveKind) {
                return prev;
              }
              return [created, ...prev];
            });
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Upload failed.";
            setUploads((prev) =>
              prev.map((u) =>
                u.localId === entry.localId ? { ...u, status: "error", error: msg } : u,
              ),
            );
          }
        }),
      );
    },
    [effectiveKind],
  );

  function openEditItem(item: MediaItem) {
    setEditingItem(item);
    setEditName(item.originalName);
    setEditAltText(item.altText ?? "");
    setEditError(null);
  }

  async function handleSaveEdit() {
    if (!editingItem || isSavingEdit) {
      return;
    }
    const trimmedName = editName.trim();
    if (trimmedName.length === 0) {
      setEditError("File name cannot be empty.");
      return;
    }
    setIsSavingEdit(true);
    setEditError(null);
    try {
      const response = await fetch(`/api/media/${encodeURIComponent(editingItem.id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          originalName: trimmedName,
          altText: editAltText.trim().length > 0 ? editAltText.trim() : null,
        }),
      });
      const data: unknown = await response.json();
      if (!response.ok || !isSingleMediaResponse(data)) {
        const msg =
          data && typeof data === "object" && "error" in data && typeof data.error === "string"
            ? data.error
            : "Could not save changes.";
        setEditError(msg);
        return;
      }
      setItems((prev) => prev.map((m) => (m.id === data.media.id ? data.media : m)));
      setEditingItem(null);
    } catch {
      setEditError("Could not save changes.");
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function handleDeleteMedia(item: MediaItem, force = false) {
    setIsDeleting(true);
    setActionError(null);
    try {
      const url = force
        ? `/api/media/${encodeURIComponent(item.id)}?force=true`
        : `/api/media/${encodeURIComponent(item.id)}`;
      const response = await fetch(url, {
        method: "DELETE",
        credentials: "include",
      });

      if (response.status === 409) {
        const data: unknown = await response.json();
        if (isMediaDeleteConflict(data)) {
          setDeleteConflict({ item, usedIn: data.usedIn });
          return;
        }
      }

      if (!response.ok) {
        throw new Error("Could not delete media file.");
      }

      setItems((prev) => prev.filter((m) => m.id !== item.id));
      setDeleteConflict(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete media file.");
    } finally {
      setIsDeleting(false);
    }
  }

  const acceptValue = ACCEPT_BY_KIND[effectiveKind ?? "all"];

  return (
    <div className="flex flex-col gap-5">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => {
          setIsDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          if (event.dataTransfer.files.length > 0) {
            void handleFilesSelected(event.dataTransfer.files);
          }
        }}
        className={`rounded-card border-2 border-dashed p-5 flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors ${
          isDragging ? "border-primary bg-primary-tint" : "border-border bg-surface"
        }`}
      >
        <div className="flex items-center gap-3 text-center sm:text-left">
          <div className="h-10 w-10 rounded-control bg-primary-tint text-primary flex items-center justify-center shrink-0">
            <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="text-body font-medium text-ink">
              Drag and drop files here, or upload from your device
            </span>
            <span className="text-caption text-ink-muted">
              PNG, JPG, WebP, GIF (10 MB) · MP4, WebM (200 MB) · MP3, WAV, M4A, OGG (50 MB) · VTT (1
              MB)
            </span>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={acceptValue}
          aria-label="Choose media files"
          onChange={(event) => {
            if (event.target.files && event.target.files.length > 0) {
              void handleFilesSelected(event.target.files);
              event.target.value = "";
            }
          }}
          className="sr-only"
        />

        <button
          type="button"
          onClick={() => {
            fileInputRef.current?.click();
          }}
          className="h-control px-4 rounded-control bg-primary hover:bg-primary-hover text-sidebar-ink text-small font-medium inline-flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Upload size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{mode === "picker" ? "Upload new" : "Upload"}</span>
        </button>
      </div>

      {uploads.length > 0 ? (
        <div className="flex flex-col gap-2" aria-label="Upload progress">
          {uploads.map((entry) => (
            <div
              key={entry.localId}
              className="rounded-control border border-border bg-surface px-3 py-2 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-3 text-small">
                <span className="font-medium text-ink truncate">{entry.fileName}</span>
                {entry.status === "error" ? (
                  <span role="alert" className="text-caption text-danger">
                    {entry.error}
                  </span>
                ) : entry.status === "done" ? (
                  <span className="text-caption text-success inline-flex items-center gap-1">
                    <Check size={12} strokeWidth={1.75} aria-hidden="true" />
                    <span>Uploaded</span>
                  </span>
                ) : (
                  <span className="text-caption text-ink-muted">{entry.progress}%</span>
                )}
              </div>
              {entry.status !== "error" ? (
                <div className="h-1.5 w-full rounded-pill bg-bg overflow-hidden">
                  <div
                    role="progressbar"
                    aria-label={`Upload progress for ${entry.fileName}`}
                    aria-valuenow={entry.progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    style={{ width: `${entry.progress}%` }}
                    className={`h-full transition-all ${
                      entry.status === "done" ? "bg-success" : "bg-primary"
                    }`}
                  />
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {mode === "library" ? (
          <div role="tablist" aria-label="Media filter" className="flex items-center gap-1">
            {FILTER_TABS.map((tab) => {
              const isActive = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setFilterTab(tab.id);
                  }}
                  className={`h-control-sm px-3 rounded-pill text-small font-medium cursor-pointer ${
                    isActive
                      ? "bg-primary-tint text-primary"
                      : "bg-surface border border-border text-ink-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-small font-medium text-ink-muted">
            Showing {lockedKind === "captions" ? "captions (.vtt)" : `${lockedKind} files`}
          </div>
        )}

        <div className="relative w-full sm:w-64">
          <Search
            size={16}
            strokeWidth={1.75}
            className="text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search media"
            placeholder="Search files..."
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
            }}
            className="w-full h-control rounded-control border border-border bg-surface pl-9 pr-3 text-body text-ink placeholder:text-ink-muted"
          />
        </div>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="rounded-control border border-danger bg-danger-tint px-3 py-2 text-small text-danger"
        >
          {actionError}
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }, (_, idx) => (
            <div
              key={idx}
              className="h-52 rounded-card border border-border bg-surface animate-pulse"
            />
          ))}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="rounded-card border border-border bg-surface p-6 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2 text-danger text-body">
            <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setReloadNonce((n) => n + 1);
            }}
            className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink cursor-pointer"
          >
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-card border border-border bg-surface p-10 text-center flex flex-col items-center gap-2">
          <ImageIcon size={28} strokeWidth={1.75} className="text-ink-muted" aria-hidden="true" />
          <p className="text-body text-ink-muted">
            {debouncedSearch
              ? `No media matches "${debouncedSearch}".`
              : "No media files yet. Upload a file above to get started."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {items.map((item) => {
            const durationLabel = formatDuration(item.durationSec);
            const dateLabel = new Date(item.createdAt).toLocaleDateString();
            return (
              <div
                key={item.id}
                className="rounded-card border border-border bg-surface overflow-hidden flex flex-col hover:shadow-card transition-shadow"
              >
                <div className="h-32 bg-bg border-b border-border flex items-center justify-center relative overflow-hidden">
                  {item.kind === "image" ? (
                    <img
                      src={item.url}
                      alt={item.altText ?? item.originalName}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : item.kind === "video" ? (
                    <div className="flex flex-col items-center gap-1 text-primary">
                      <VideoIcon size={28} strokeWidth={1.75} aria-hidden="true" />
                      {durationLabel ? (
                        <span className="text-caption font-medium text-ink">{durationLabel}</span>
                      ) : (
                        <span className="text-caption text-ink-muted">Video</span>
                      )}
                    </div>
                  ) : item.kind === "audio" ? (
                    <div className="flex flex-col items-center gap-1 text-primary">
                      <Volume2 size={28} strokeWidth={1.75} aria-hidden="true" />
                      {durationLabel ? (
                        <span className="text-caption font-medium text-ink">{durationLabel}</span>
                      ) : (
                        <span className="text-caption text-ink-muted">Audio</span>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-primary">
                      <Captions size={28} strokeWidth={1.75} aria-hidden="true" />
                      <span className="text-caption text-ink-muted">WebVTT</span>
                    </div>
                  )}
                </div>

                <div className="p-3 flex flex-col gap-1 flex-1">
                  <span
                    className="text-small font-semibold text-ink truncate"
                    title={item.originalName}
                  >
                    {item.originalName}
                  </span>
                  <span className="text-caption text-ink-muted">
                    {formatBytes(item.sizeBytes)} · {dateLabel}
                  </span>
                  {item.altText ? (
                    <span className="text-caption text-ink-muted truncate" title={item.altText}>
                      Alt: {item.altText}
                    </span>
                  ) : null}
                </div>

                <div className="px-3 pb-3 flex items-center justify-end gap-1.5">
                  {mode === "picker" && onPick ? (
                    <button
                      type="button"
                      onClick={() => {
                        onPick(item);
                      }}
                      className="w-full h-control-sm px-3 rounded-control bg-primary hover:bg-primary-hover text-sidebar-ink text-small font-medium cursor-pointer"
                    >
                      Select
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-label={`Edit ${item.originalName}`}
                        onClick={() => {
                          openEditItem(item);
                        }}
                        className="h-control-sm px-2.5 rounded-control border border-border bg-surface hover:bg-bg text-small text-ink inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil size={13} strokeWidth={1.75} aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${item.originalName}`}
                        onClick={() => {
                          void handleDeleteMedia(item, false);
                        }}
                        className="h-control-sm px-2.5 rounded-control border border-border bg-surface hover:bg-danger-tint text-small text-danger inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editingItem ? (
        <div
          className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSavingEdit) {
              setEditingItem(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-media-title"
            className="w-full max-w-md rounded-dialog bg-surface border border-border shadow-dialog p-6 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-media-title" className="text-h3 font-semibold text-ink">
                Edit media details
              </h2>
              <button
                type="button"
                aria-label="Close edit media dialog"
                onClick={() => {
                  setEditingItem(null);
                }}
                className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer"
              >
                <X size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            {editError ? (
              <p role="alert" className="text-small text-danger">
                {editError}
              </p>
            ) : null}

            <div className="flex flex-col gap-1">
              <label htmlFor="edit-media-name" className="text-small font-medium text-ink">
                File name
              </label>
              <input
                id="edit-media-name"
                type="text"
                maxLength={255}
                value={editName}
                onChange={(event) => {
                  setEditName(event.target.value);
                }}
                className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="edit-media-alt" className="text-small font-medium text-ink">
                Default alt text (optional)
              </label>
              <input
                id="edit-media-alt"
                type="text"
                maxLength={500}
                value={editAltText}
                placeholder="Describe this asset"
                onChange={(event) => {
                  setEditAltText(event.target.value);
                }}
                className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                }}
                className="h-control px-4 rounded-control border border-border bg-surface hover:bg-bg text-body font-medium text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingEdit}
                onClick={() => {
                  void handleSaveEdit();
                }}
                className="h-control px-4 rounded-control bg-primary hover:bg-primary-hover text-sidebar-ink text-body font-medium cursor-pointer disabled:opacity-60"
              >
                Save changes
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {deleteConflict ? (
        <div
          className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isDeleting) {
              setDeleteConflict(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-media-conflict-title"
            className="w-full max-w-md rounded-dialog bg-surface border border-border shadow-dialog p-6 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="delete-media-conflict-title" className="text-h3 font-semibold text-ink">
                Media file is in use
              </h2>
              <button
                type="button"
                aria-label="Close delete warning"
                onClick={() => {
                  setDeleteConflict(null);
                }}
                className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer"
              >
                <X size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <p className="text-body text-ink">
              <strong>{deleteConflict.item.originalName}</strong> is currently used in:
            </p>
            <ul className="list-disc pl-5 text-small text-ink-muted flex flex-col gap-1">
              {deleteConflict.usedIn.map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteConflict(null);
                }}
                className="h-control px-4 rounded-control border border-border bg-surface hover:bg-bg text-body font-medium text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  void handleDeleteMedia(deleteConflict.item, true);
                }}
                className="h-control px-4 rounded-control bg-danger text-sidebar-ink hover:opacity-90 text-body font-medium cursor-pointer disabled:opacity-60"
              >
                Delete anyway
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
