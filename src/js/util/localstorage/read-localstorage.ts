// Reads localStorage without ever throwing: storage can be disabled (private
// mode, blocked site data) and then merely touching it raises. Null means
// "nothing usable there".
export const readLocalStorage = (key: string): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

// Writes without throwing (quota full, storage blocked). Returns whether it stuck.
export const writeLocalStorage = (key: string, value: string): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};

// Removes without throwing.
export const removeLocalStorage = (key: string): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // nothing saved, or storage unavailable
  }
};
