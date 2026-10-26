import { useEffect, useState, useMemo, useCallback } from 'react';
import { useDispatch } from 'react-redux'
import { useAppSelector } from '@/features/store/hooks'
import LRU from 'lru';
import { buildApiUrl, SOURCES } from '@sttm/banidb';
import { SET_LOADING_ANG, SET_PREFETCH_ANG } from '@/features/actions';
import { MAX_ANGS } from '@/constants';
import cacheAngsData from '../cache-angs-data';

interface IUseFetchAngData {
  ang: number
  source: keyof typeof SOURCES
  isSehajPaathMode: boolean
}

// Why the reader's Ang couldn't be shown: BaniDB has no such page, the
// request took too long, or it failed some other way. Empty when it loaded.
export type AngFetchError = '' | 'not-found' | 'timeout' | 'failed';

// How long to wait for BaniDB before showing an error with Retry, instead of
// the skeleton forever.
const ANG_TIMEOUT_MS = 10_000;

// Keep every cached Baani mounted — a window around currentAng would
// unmount earlier Baanis on forward nav, shrinking the doc above the
// user and clamping their scroll.
const _getFetchedAngs = (cacheAngsData: typeof LRU) => {
  const result: Record<number, any> = {};
  const keys = (cacheAngsData.keys as string[])
    .map((k) => Number(k))
    .filter((n) => !Number.isNaN(n))
    .sort((a, b) => a - b);
  for (const key of keys) {
    // peek, not get — get would bump every key to MRU each render.
    const value = cacheAngsData.peek(key);
    if (value) result[key] = value;
  }
  return result;
}

export const useFetchAngData = ({ ang, source, isSehajPaathMode }: IUseFetchAngData) => {
  const dispatch = useDispatch();
  const { prefetchAng } = useAppSelector(store => store);
  const [errorFetchingAngData, setErrorFetchingAngData] = useState<AngFetchError>('');
  const [angsDataMap, setAngsDataMap] = useState<any>({});
  // Bumped by retryAngFetch so the effect runs the same request again.
  const [attempt, setAttempt] = useState(0);
  const maxAng = MAX_ANGS[source as keyof typeof MAX_ANGS] ?? MAX_ANGS.G;
  // A prefetch past the last Ang of the source has nothing to fetch.
  const isPrefetch = !!prefetchAng && prefetchAng <= maxAng;
  const angToFetch = isPrefetch ? prefetchAng : ang;
  const url = useMemo(() => buildApiUrl({ ang: angToFetch, source, API_URL: process.env.API_URL }), [angToFetch, source]);

  const retryAngFetch = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (prefetchAng && !isPrefetch) {
      dispatch({ type: SET_PREFETCH_ANG, payload: undefined });
      return;
    }

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, ANG_TIMEOUT_MS);

    const fetchAngData = async (url: string) => {

      // Setting global state for ang loading
      dispatch({ type: SET_LOADING_ANG, payload: true });
      // A new Ang gets a clean slate: an earlier "not found" must not stick
      // to the next, valid one.
      if (!isPrefetch) setErrorFetchingAngData('');

      try {
        if (!cacheAngsData.get(angToFetch)) {
          // Api Request and Response
          const response = await fetch(url, { signal: controller.signal });
          if (response.status === 404) throw Object.assign(new Error('not found'), { kind: 'not-found' });
          const angData = await response.json();
          if (response.status !== 200 || !angData || typeof angData !== 'object') {
            throw new Error(`ang ${angToFetch}: ${response.status}`);
          }
          // Only a real page is cached; an error body would be shown as an Ang.
          cacheAngsData.set(angToFetch, angData);
        }
        setAngsDataMap(_getFetchedAngs(cacheAngsData));
      } catch (error) {
        // The reader's own Ang failing is an error page; a Sehaj Paath
        // prefetch failing just means the next page isn't ready yet.
        if (!isPrefetch) {
          const kind = (error as { kind?: AngFetchError })?.kind;
          setErrorFetchingAngData(kind ?? (timedOut ? 'timeout' : 'failed'));
        }
      } finally {
        clearTimeout(timer);
        if (isPrefetch) {
          dispatch({ type: SET_PREFETCH_ANG, payload: undefined });
        }
        // Dispatch for handling global state for ang
        setTimeout(() => {
          dispatch({ type: SET_LOADING_ANG, payload: false });
        }, 0) // kind of hack to make sure our DOM gets populated with data by now.
      }
    }

    fetchAngData(url);

    return () => clearTimeout(timer);
  }, [url, attempt]);

  useEffect(() => {
    if (!isSehajPaathMode) {
      //clear cache
      cacheAngsData.clear();
    }
  }, [isSehajPaathMode])

  return {
    errorFetchingAngData,
    angsDataMap,
    retryAngFetch,
  }
}
