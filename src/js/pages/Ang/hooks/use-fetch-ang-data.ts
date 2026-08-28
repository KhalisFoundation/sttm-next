import { useEffect, useState, useMemo } from 'react';
import { useDispatch } from 'react-redux'
import { useAppSelector } from '@/features/store/hooks'
import LRU from 'lru';
import { buildApiUrl, SOURCES } from '@sttm/banidb';
import { SET_LOADING_ANG, SET_PREFETCH_ANG } from '@/features/actions';
import { trackEvent, ACTIONS } from '@/util/analytics';
import cacheAngsData from '../cache-angs-data';

interface IUseFetchAngData {
  ang: number
  source: keyof typeof SOURCES
  isSehajPaathMode: boolean
}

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
  const [errorFetchingAngData, setErrorFetchingAngData] = useState<string>('');
  const [angsDataMap, setAngsDataMap] = useState<any>({});
  const angToFetch = prefetchAng || ang;
  const url = useMemo(() => buildApiUrl({ ang: angToFetch, source, API_URL: process.env.API_URL }), [angToFetch, source]);

  useEffect(() => {
    const fetchAngData = async (url: string) => {

      // Setting global state for ang loading
      dispatch({ type: SET_LOADING_ANG, payload: true });

      if (!cacheAngsData.get(angToFetch)) {
        // Api Request and Response
        const response = await fetch(url);
        if (response.status !== 200) {
          setErrorFetchingAngData("Error fetching ang");
          trackEvent(ACTIONS.ANG_FETCH_FAILED, { ang: angToFetch, source, status: response.status });
        }
        const angData = await response.json();
        cacheAngsData.set(angToFetch, angData);
      }

      setAngsDataMap(_getFetchedAngs(cacheAngsData));

      if (prefetchAng) {
        dispatch({ type: SET_PREFETCH_ANG, payload: undefined });
      }

      // Dispatch for handling global state for ang
      setTimeout(() => {
        dispatch({ type: SET_LOADING_ANG, payload: false });
      }, 0) // kind of hack to make sure our DOM gets populated with data by now.
    }

    // A network throw here was previously swallowed (unhandled rejection) —
    // surface it so ang-load failures are measurable.
    fetchAngData(url).catch(() => {
      setErrorFetchingAngData("Error fetching ang");
      dispatch({ type: SET_LOADING_ANG, payload: false });
      trackEvent(ACTIONS.ANG_FETCH_FAILED, { ang: angToFetch, source, reason: 'network' });
    });

  }, [url]);

  useEffect(() => {
    if (!isSehajPaathMode) {
      //clear cache
      cacheAngsData.clear();
    }
  }, [isSehajPaathMode])

  return {
    errorFetchingAngData,
    angsDataMap
  }
}