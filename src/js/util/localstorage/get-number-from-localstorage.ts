import { readLocalStorage } from './read-localstorage';

// A saved number, or the default when the key is missing or the value isn't a
// finite number (NaN in font sizes gave broken CSS).
export const getNumberFromLocalStorage = (key: string, defaultValue: number): number => {
  const value = readLocalStorage(key);
  if (value === null || value.trim() === '') return defaultValue;
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : defaultValue;
};
