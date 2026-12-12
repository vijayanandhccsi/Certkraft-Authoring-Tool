import { useCallback, useEffect, useRef } from "react";

interface HistoryStack<T> {
  past: T[];
  future: T[];
}

export function useUndoRedo<T>(options: {
  activeKey: string | null;
  currentValue: T;
  isModalOpen: boolean;
  onApply: (nextValue: T) => void;
}) {
  const { activeKey, currentValue, isModalOpen, onApply } = options;
  const historyByKeyRef = useRef<Record<string, HistoryStack<T>>>({});

  const record = useCallback((key: string, previousValue: T) => {
    const entry = historyByKeyRef.current[key] ?? { past: [], future: [] };
    entry.past = [...entry.past.slice(-49), previousValue];
    entry.future = [];
    historyByKeyRef.current[key] = entry;
  }, []);

  const undo = useCallback(() => {
    if (!activeKey) {
      return;
    }
    const entry = historyByKeyRef.current[activeKey];
    if (!entry || entry.past.length === 0) {
      return;
    }
    const previous = entry.past[entry.past.length - 1];
    if (previous === undefined) {
      return;
    }
    entry.past = entry.past.slice(0, -1);
    entry.future = [currentValue, ...entry.future.slice(0, 49)];
    onApply(previous);
  }, [activeKey, currentValue, onApply]);

  const redo = useCallback(() => {
    if (!activeKey) {
      return;
    }
    const entry = historyByKeyRef.current[activeKey];
    if (!entry || entry.future.length === 0) {
      return;
    }
    const next = entry.future[0];
    if (next === undefined) {
      return;
    }
    entry.future = entry.future.slice(1);
    entry.past = [...entry.past.slice(-49), currentValue];
    onApply(next);
  }, [activeKey, currentValue, onApply]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isModalOpen || !(event.ctrlKey || event.metaKey) || event.altKey) {
        return;
      }
      const activeEl = document.activeElement;
      if (activeEl instanceof HTMLElement && activeEl.dataset.lessonMeta === "true") {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if (key === "y" || (key === "z" && event.shiftKey)) {
        event.preventDefault();
        redo();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isModalOpen, redo, undo]);

  return { record, undo, redo };
}
