import { useCallback, useEffect, useRef, useState } from "react";
import type { SaveStatus } from "../components/EditorRibbon";

export function useAutosave() {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [errorToast, setErrorToast] = useState<string | null>(null);

  const timersRef = useRef<Map<string, number>>(new Map());
  const pendingRetryRef = useRef<(() => Promise<void>) | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setErrorToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setErrorToast(null);
    }, 4000);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const clearScheduled = useCallback((key: string) => {
    const existing = timersRef.current.get(key);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      timersRef.current.delete(key);
    }
  }, []);

  const scheduleDebounced = useCallback(
    (key: string, delayMs: number, task: () => Promise<void>) => {
      clearScheduled(key);
      const timerId = window.setTimeout(() => {
        timersRef.current.delete(key);
        void task();
      }, delayMs);
      timersRef.current.set(key, timerId);
    },
    [clearScheduled],
  );

  const setPendingRetry = useCallback((retryFn: (() => Promise<void>) | null) => {
    pendingRetryRef.current = retryFn;
  }, []);

  const retrySave = useCallback(() => {
    if (pendingRetryRef.current) {
      void pendingRetryRef.current();
    }
  }, []);

  return {
    saveStatus,
    setSaveStatus,
    errorToast,
    showToast,
    clearScheduled,
    scheduleDebounced,
    setPendingRetry,
    retrySave,
  };
}
