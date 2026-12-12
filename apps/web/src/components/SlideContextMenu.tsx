import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  ClipboardPaste,
  Copy,
  CopyPlus,
  EyeOff,
  Lock,
  Scissors,
  Trash2,
  Unlock,
} from "lucide-react";
import type { SlideZOrderAction } from "../hooks/useSlideLesson";

interface SlideContextMenuProps {
  x: number;
  y: number;
  isLocked: boolean;
  canPaste: boolean;
  onCut: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onZOrder: (action: SlideZOrderAction) => void;
  onToggleLock: () => void;
  onHide: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function SlideContextMenu({
  x,
  y,
  isLocked,
  canPaste,
  onCut,
  onCopy,
  onPaste,
  onDuplicate,
  onZOrder,
  onToggleLock,
  onHide,
  onDelete,
  onClose,
}: SlideContextMenuProps) {
  function runAndClose(fn: () => void) {
    fn();
    onClose();
  }

  return (
    <div
      role="menu"
      aria-label="Object actions"
      style={{ left: `${x}px`, top: `${y}px` }}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
      className="fixed z-50 w-52 rounded-card border border-border bg-surface shadow-dialog p-1 flex flex-col gap-0.5 text-small text-ink"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onCut)}
        className="h-control-sm px-2 rounded-control hover:bg-bg inline-flex items-center gap-2 text-left cursor-pointer"
      >
        <Scissors size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Cut</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onCopy)}
        className="h-control-sm px-2 rounded-control hover:bg-bg inline-flex items-center gap-2 text-left cursor-pointer"
      >
        <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Copy</span>
      </button>
      <button
        type="button"
        role="menuitem"
        disabled={!canPaste}
        onClick={() => runAndClose(onPaste)}
        className="h-control-sm px-2 rounded-control hover:bg-bg inline-flex items-center gap-2 text-left cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <ClipboardPaste size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Paste</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onDuplicate)}
        className="h-control-sm px-2 rounded-control hover:bg-bg inline-flex items-center gap-2 text-left cursor-pointer"
      >
        <CopyPlus size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Duplicate</span>
      </button>

      <div className="my-1 border-t border-border" />

      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(() => onZOrder("front"))}
        className="h-control-sm px-2 rounded-control hover:bg-bg inline-flex items-center gap-2 text-left cursor-pointer"
      >
        <ArrowUpToLine size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Bring to front</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(() => onZOrder("forward"))}
        className="h-control-sm px-2 rounded-control hover:bg-bg inline-flex items-center gap-2 text-left cursor-pointer"
      >
        <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Bring forward</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(() => onZOrder("backward"))}
        className="h-control-sm px-2 rounded-control hover:bg-bg inline-flex items-center gap-2 text-left cursor-pointer"
      >
        <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Send backward</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(() => onZOrder("back"))}
        className="h-control-sm px-2 rounded-control hover:bg-bg inline-flex items-center gap-2 text-left cursor-pointer"
      >
        <ArrowDownToLine size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Send to back</span>
      </button>

      <div className="my-1 border-t border-border" />

      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onToggleLock)}
        className="h-control-sm px-2 rounded-control hover:bg-bg inline-flex items-center gap-2 text-left cursor-pointer"
      >
        {isLocked ? (
          <Unlock size={14} strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
        )}
        <span>{isLocked ? "Unlock" : "Lock"}</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onHide)}
        className="h-control-sm px-2 rounded-control hover:bg-bg inline-flex items-center gap-2 text-left cursor-pointer"
      >
        <EyeOff size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Hide</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onDelete)}
        className="h-control-sm px-2 rounded-control hover:bg-danger-tint text-danger inline-flex items-center gap-2 text-left cursor-pointer"
      >
        <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Delete</span>
      </button>
    </div>
  );
}
