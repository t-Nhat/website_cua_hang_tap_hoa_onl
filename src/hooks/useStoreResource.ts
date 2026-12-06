"use client";

import { useCallback, useEffect, useState } from "react";
import { errorMessage, storeRequest } from "@/lib/store/client";

type Resource<T> = { data: T; error?: never } | { data?: never; error: string };

export function useStoreResource<T>(path: string) {
  const [result, setResult] = useState<{ path: string; value: Resource<T> }>();
  const reload = useCallback((signal?: AbortSignal) => {
    return storeRequest<T>(path, "GET", undefined, signal).then((data) => {
      if (!signal?.aborted) setResult({ path, value: { data } });
    }, (error: unknown) => {
      if (!signal?.aborted) setResult({ path, value: { error: errorMessage(error) } });
    });
  }, [path]);
  useEffect(() => {
    const controller = new AbortController();
    void reload(controller.signal);
    return () => controller.abort();
  }, [reload]);
  const value = result?.path === path ? result.value : undefined;
  return { data: value?.data, error: value?.error, loading: !value, reload };
}
