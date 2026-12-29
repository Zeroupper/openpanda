import { useEffect, useRef, useState } from "react";
import { ShownError } from "../core/shown-error";
import { tr } from "../languages/tr";

export function errorMessage(e: unknown): string {
  if (e instanceof ShownError) return e.message;
  console.warn(e);
  return tr("Something went wrong, try again.");
}

/** Runs one request at a time. */
export function useRequest() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  function cancel() {
    active.current?.abort();
    setBusy(false);
  }

  /** A late answer must not replace another request or a local exercise. */
  async function run<T>(request: (signal: AbortSignal) => Promise<T>, onDone: (result: T) => void) {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setBusy(true);
    setError(undefined);
    try {
      const result = await request(signal);
      if (!signal.aborted) onDone(result);
    } catch (e) {
      if (!signal.aborted) setError(errorMessage(e));
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }
  return { busy, error, run, cancel };
}
