"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { errorMessage } from "./api";

interface Result<T> {
  key: string | null; // which request this result belongs to
  data: T | null;
  error: string | null;
}

/**
 * Loads data from the API when the component mounts and whenever `deps` change.
 * Returns { data, loading, error, reload, setData } so pages can show
 * loading, error and empty states. While reloading, the previous data stays
 * visible so the page does not flash.
 */
export function useApi<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [version, setVersion] = useState(0);
  const key = JSON.stringify([deps, version]);
  const [result, setResult] = useState<Result<T>>({ key: null, data: null, error: null });
  const load = useEffectEvent(loader);

  useEffect(() => {
    let active = true;
    load().then(
      (data) => active && setResult({ key, data, error: null }),
      (err) => active && setResult((r) => ({ key, data: r.data, error: errorMessage(err) })),
    );
    return () => {
      active = false; // ignore answers to requests that are out of date
    };
  }, [key]);

  const loading = result.key !== key;
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((data: T) => setResult((r) => ({ ...r, data })), []);

  return { data: result.data, loading, error: loading ? null : result.error, reload, setData };
}
