"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./api";

export function useResource<T>(path: string | null) {
  const [result, setResult] = useState<{path: string; data?: T; error?: Error}>();
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(old => old + 1), []);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setResult({ path, data });
    }).catch(error => {
      if (controller.signal.aborted) return;
      const transient = error instanceof ApiError && (error.status === 0 || error.status >= 500);
      // A dropped poll or a restart must not wipe data already on screen (and stop checkout polling).
      setResult(old => transient && old?.path === path && old.data !== undefined
        ? old : { path, error: error instanceof Error ? error : new Error("Request failed.") });
    });
    return () => controller.abort();
  }, [path, revision]);
  const current = result?.path === path ? result : undefined;
  const unauthorized = current?.error instanceof ApiError && current.error.status === 401;
  return { data: current?.data, error: current?.error, pending: Boolean(path && !current), unauthorized, reload };
}
