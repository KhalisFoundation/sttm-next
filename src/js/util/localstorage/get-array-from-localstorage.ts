import { readLocalStorage } from './read-localstorage';

// A saved JSON array, or the default when the key is missing, isn't JSON, isn't
// an array, or holds items `isItem` rejects (by default: items of the same type
// as the default's first item, so a list of language codes stays strings).
// Never writes: a reader with storage blocked or full must still get defaults.
export const getArrayFromLocalStorage = <T>(
  key: string,
  defaultValue: T[] = [],
  isItem: (item: unknown) => boolean = (item) =>
    defaultValue.length === 0 || typeof item === typeof defaultValue[0],
): T[] => {
  const value = readLocalStorage(key);
  if (value === null || value === '') return defaultValue;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return defaultValue;
    return parsed.filter(isItem) as T[];
  } catch {
    return defaultValue;
  }
};
