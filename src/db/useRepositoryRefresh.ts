import { useCallback, useEffect, useRef, useState } from "react";

type ReadState = {
  status: "loading" | "ready" | "failed";
  hasData: boolean;
};

export type RepositoryState = ReadState & {
  refresh: () => Promise<void>;
  writeFailed: boolean;
};

// Keep both callbacks stable. A newer refresh or unmount invalidates pending reads.
export function useRepositoryRefresh<T>(read: () => Promise<T>, apply: (data: T) => void) {
  const request = useRef<symbol | null>(null);
  const [state, setState] = useState<ReadState>({ status: "loading", hasData: false });
  const [writeFailed, setWriteFailed] = useState(false);

  const load = useCallback(() => {
    const id = Symbol();
    request.current = id;
    return read().then(
      (data) => {
        if (id !== request.current) return;
        apply(data);
        setState({ status: "ready", hasData: true });
      },
      () => {
        if (id === request.current) {
          setState((previous) => ({ ...previous, status: "failed" }));
        }
      }
    );
  }, [read, apply]);

  useEffect(() => {
    void load();
    return () => {
      request.current = null;
    };
  }, [load]);

  function refresh() {
    setState((previous) => ({ ...previous, status: "loading" }));
    return load();
  }

  async function save(write: () => Promise<unknown>) {
    setWriteFailed(false);
    try {
      await write();
    } catch {
      setWriteFailed(true);
      return;
    }
    if (request.current !== null) await refresh();
  }

  return { ...state, refresh, save, writeFailed };
}
