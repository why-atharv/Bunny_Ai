import { useSyncExternalStore } from "react";

/**
 * A tiny localStorage-backed store that React components, Bunny's voice
 * tools and the background scheduler can all share. Changes made in one
 * place (e.g. "Bunny, add a task") show up everywhere instantly.
 */
export function persisted<T>(key: string, initial: T) {
  let value: T = initial;
  try {
    const raw = localStorage.getItem(key);
    if (raw != null) value = JSON.parse(raw) as T;
  } catch {}
  const subs = new Set<() => void>();
  const emit = () => subs.forEach((f) => f());

  const get = () => value;
  const set = (next: T | ((v: T) => T)) => {
    value = typeof next === "function" ? (next as (v: T) => T)(value) : next;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
    emit();
  };
  const subscribe = (f: () => void) => {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  };
  // Keep several open tabs (or the installed app + a tab) in sync
  window.addEventListener("storage", (e) => {
    if (e.key !== key) return;
    try {
      value = e.newValue ? (JSON.parse(e.newValue) as T) : initial;
    } catch {}
    emit();
  });

  return {
    key,
    get,
    set,
    subscribe,
    reset: () => set(initial),
    use: () => useSyncExternalStore(subscribe, get),
  };
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
