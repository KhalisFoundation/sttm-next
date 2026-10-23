import { readLocalStorage } from './read-localstorage';

// Only the string 'true' counts; anything else, including junk, is false
// unless the key is missing, which gives the default.
export const getBooleanFromLocalStorage = (key: string, defaultValue: boolean = false): boolean => {
  const value = readLocalStorage(key);
  if (value === null) return defaultValue;
  return value === 'true';
};
