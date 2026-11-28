import {useCallback, useEffect, useRef, useState} from 'react';
import type {ToastItem, ToastType} from '../types/sales';
import {generateEntryId} from '../utils/formatters';

const MAX_TOASTS = 3;
const TOAST_DURATION_MS = 3000;

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'success') => {
      const id = generateEntryId();

      setToasts((prev) => {
        const next = [...prev, {id, message, type}];
        if (next.length > MAX_TOASTS) {
          const evicted = next[0];
          const oldTimer = timersRef.current.get(evicted.id);
          if (oldTimer !== undefined) {
            window.clearTimeout(oldTimer);
            timersRef.current.delete(evicted.id);
          }
          return next.slice(next.length - MAX_TOASTS);
        }
        return next;
      });

      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, TOAST_DURATION_MS);
      timersRef.current.set(id, timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return {toasts, showToast, dismissToast};
}
