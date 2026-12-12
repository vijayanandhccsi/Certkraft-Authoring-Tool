import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { BLOCK_CATALOG, type BlockCategory, type BlockType } from "@certkraft/blocks";
import { BlockIcon } from "./BlockIcon";

interface BlockPickerPopoverProps {
  isOpen: boolean;
  onSelect: (type: BlockType) => void;
  onClose: () => void;
}

const CATEGORY_ORDER: ReadonlyArray<BlockCategory> = [
  "Text",
  "Callouts",
  "Code",
  "Layout",
  "Media",
  "Interactive",
];

export function BlockPickerPopover({ isOpen, onSelect, onClose }: BlockPickerPopoverProps) {
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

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

    function handlePointerDown(event: MouseEvent) {
      const target = event.target;
      if (
        containerRef.current &&
        target instanceof Node &&
        !containerRef.current.contains(target)
      ) {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [isOpen, onClose]);

  const grouped = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const filtered = normalized
      ? BLOCK_CATALOG.filter(
          (item) =>
            item.label.toLowerCase().includes(normalized) ||
            item.description.toLowerCase().includes(normalized) ||
            item.category.toLowerCase().includes(normalized) ||
            item.type.toLowerCase().includes(normalized),
        )
      : BLOCK_CATALOG;

    return CATEGORY_ORDER.map((category) => ({
      category,
      items: filtered.filter((item) => item.category === category),
    })).filter((group) => group.items.length > 0);
  }, [query]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-label="Choose block type"
      className="mt-2 w-full max-w-md rounded-card border border-border bg-surface shadow-dialog p-3 z-30"
    >
      <div className="flex items-center gap-2 pb-2 border-b border-border">
        <Search
          size={16}
          strokeWidth={1.75}
          className="text-ink-muted shrink-0"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search blocks"
          placeholder="Search blocks..."
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          className="flex-1 min-w-0 h-control-sm bg-transparent text-small text-ink placeholder:text-ink-muted focus:outline-none"
        />
        <button
          type="button"
          aria-label="Close block picker"
          onClick={onClose}
          className="h-7 w-7 rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer"
        >
          <X size={14} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 max-h-80 overflow-y-auto flex flex-col gap-3">
        {grouped.length === 0 ? (
          <p className="py-4 text-center text-small text-ink-muted">No matching blocks.</p>
        ) : (
          grouped.map((group) => (
            <div key={group.category} className="flex flex-col gap-1">
              <span className="px-2 text-overline font-semibold uppercase tracking-overline text-ink-muted">
                {group.category}
              </span>
              {group.items.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => {
                    onSelect(item.type);
                  }}
                  className="w-full px-2.5 py-2 rounded-control hover:bg-primary-tint text-left flex items-start gap-2.5 cursor-pointer group"
                >
                  <div className="mt-0.5 text-primary shrink-0">
                    <BlockIcon type={item.type} size={16} />
                  </div>
                  <div className="min-w-0 flex flex-col">
                    <span className="text-small font-medium text-ink">{item.label}</span>
                    <span className="text-caption text-ink-muted">{item.description}</span>
                  </div>
                </button>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
