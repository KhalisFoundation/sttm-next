import React, { useState, useEffect, useRef, useCallback } from 'react';
import { TEXTS } from '@/constants';

export interface FetchState {
  loading: boolean;
  res: Response | null;
  // Response body from `transform(res)` (defaults to `res.json()`). Left as `any`
  // because render-prop consumers read arbitrary fields off it without narrowing;
  // tightening to `unknown` cascades type errors across every Fetch call site.
  data: any;
  error: unknown;
  // Runs the request again, e.g. from a Retry button.
  refetch: () => void;
}

interface FetchProps {
  url: string;
  children: (state: FetchState) => React.ReactNode;
  options?: RequestInit;
  timeout?: number;
  transform?: (res: Response) => Promise<unknown>;
}

// A response that isn't a success. BaniDB answers some errors with a JSON
// body ({ error: … }); when it does, that body is kept on `data` so a caller
// that knows the shape can show its own message.
export class FetchStatusError extends Error {
  constructor(public readonly status: number) {
    super(`Request failed with status ${status}`);
    this.name = 'FetchStatusError';
  }
}

const parseJson = (res: Response) => res.json();

const Fetch: React.FC<FetchProps> = ({
  url,
  children,
  options = {},
  timeout = 10000,
  transform = parseJson,
}) => {
  const mountedRef = useRef(true);
  // Bumped on every request so a superseded (older `url`) response that resolves
  // late can't overwrite the newest one — e.g. switching language and the
  // previous fetch landing after the current one.
  const requestIdRef = useRef(0);
  // Stable identity so a Retry button never re-creates the state object.
  const refetchRef = useRef<() => void>(() => {});
  const refetch = useCallback(() => refetchRef.current(), []);

  const [state, setState] = useState<FetchState>({
    loading: true,
    res: null,
    data: null,
    error: null,
    refetch,
  });

  const fetchData = useCallback(() => {
    const requestId = ++requestIdRef.current;
    const isCurrent = () => mountedRef.current && requestId === requestIdRef.current;
    setState((s) => ({ ...s, loading: true }));

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(reject, timeout, new Error(TEXTS.TIMEOUT_ERROR));
    });

    Promise.race([timeoutPromise, fetch(url, options)])
      .then(async (res) => {
        // A 5xx HTML page, a rate-limit text, a 404: all were handed to the
        // page as data before. They're errors; a JSON body is still kept.
        if (!res.ok) {
          const body = await transform(res).catch(() => null);
          if (isCurrent()) setState({ loading: false, res, data: body, error: new FetchStatusError(res.status), refetch });
          return;
        }
        try {
          const data = await transform(res);
          if (isCurrent()) setState({ loading: false, res, data, error: null, refetch });
        } catch (error) {
          if (isCurrent()) setState({ loading: false, res, data: null, error, refetch });
        }
      })
      .catch((error) => {
        if (isCurrent()) setState({ loading: false, res: null, data: null, error, refetch });
      })
      .finally(() => clearTimeout(timer));
  }, [url, timeout]);
  refetchRef.current = fetchData;

  useEffect(() => {
    mountedRef.current = true;
    fetchData();
    return () => { mountedRef.current = false; };
  }, [fetchData]);

  return <>{children(state)}</>;
};

export default Fetch;
