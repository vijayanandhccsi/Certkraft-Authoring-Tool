import { useEffect } from "react";
import { X } from "lucide-react";
import type { MediaKindType } from "@certkraft/blocks";
import type { MediaItem } from "../lib/media-api";
import { MediaLibraryPanel } from "./MediaLibraryPanel";

interface MediaPickerDialogProps {
  isOpen: boolean;
  kind: MediaKindType;
  onSelect: (item: MediaItem) => void;
  onClose: () => void;
}

const TITLE_BY_KIND: Record<MediaKindType, string> = {
  image: "Choose image",
  video: "Choose video",
  audio: "Choose audio",
  captions: "Choose captions (.vtt)",
};

export function MediaPickerDialog({ isOpen, kind, onSelect, onClose }: MediaPickerDialogProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="media-picker-title"
        className="w-full max-w-4xl max-h-[85vh] rounded-dialog bg-surface border border-border shadow-dialog flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <h2 id="media-picker-title" className="text-h3 font-semibold text-ink">
            {TITLE_BY_KIND[kind]}
          </h2>
          <button
            type="button"
            aria-label="Close media picker"
            onClick={onClose}
            className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          <MediaLibraryPanel mode="picker" lockedKind={kind} onPick={onSelect} />
        </div>
      </div>
    </div>
  );
}
