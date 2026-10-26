import { SOURCES, SOURCES_WITH_ANG, TYPES as _TYPES } from '@sttm/banidb';
import { SEARCH_TYPES } from './search-types';

export { SOURCES, SOURCES_WITH_ANG };

// Sources offered in the search filter: all but Amrit Keertan, which is browsed
// from its own index page instead.
export const SEARCH_SOURCES: Record<string, string> = Object.fromEntries(
  Object.entries(SOURCES).filter(([key]) => key !== 'A'),
);

// A source from a URL or an earlier visit's saved filter, or `fallback` when
// it isn't one the filter offers any more (e.g. Amrit Keertan).
export const toSearchSource = (source: string | null | undefined, fallback: string) =>
  source && Object.prototype.hasOwnProperty.call(SEARCH_SOURCES, source) ? source : fallback;

// A search type from a URL or a saved filter, or `fallback` when it isn't one
// of SEARCH_TYPES (an out-of-range type used to be looked up in PLACEHOLDERS
// and crash the search form on every page).
export const toSearchType = (type: string | number | null | undefined, fallback: number): number => {
  const parsed = typeof type === 'number' ? type : parseInt(String(type ?? ''), 10);
  return Object.values(SEARCH_TYPES).includes(parsed) ? parsed : fallback;
};

export const BANI_LENGTH_COLS = {
  short: 'existsSGPC',
  medium: 'existsMedium',
  long: 'existsTaksal',
  extralong: 'existsBuddhaDal',
};

export const TYPES = _TYPES.filter((_value, index) =>
  Object.values(SEARCH_TYPES).includes(index)
);

export const SHORT_DOMAIN = 'sttm.co';
export const HUKAMNAMA_AUDIO_URL =
  '//hs.sgpc.net/uploadhukamnama/hukamnama.mp3';
export const API_URL = 'https://audio.sikhitothemax.org/v1/';
