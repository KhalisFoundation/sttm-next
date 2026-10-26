import { readLocalStorage } from './read-localstorage';

// A saved string, or the default when the key is missing or, when `allowed` is
// given, the value isn't one of the known options (a visraam source with a
// space in it used to end up in classList.add and throw).
export const getStringFromLocalStorage = (
  key: string,
  defaultValue: string | null = null,
  allowed?: readonly string[],
): string | null => {
  const value = readLocalStorage(key);
  if (value === null) return defaultValue;
  if (allowed && !allowed.includes(value)) return defaultValue;
  return value;
};
