//   Saves to localStorage in next animation frame.

export const saveToLocalStorage = (
  key: string,
  value: string | number | boolean
) => {
  if (typeof window === 'undefined') return;
  requestAnimationFrame(() => {
    try {
      localStorage.setItem(key, String(value));
    } catch {
      // Storage blocked or full: the setting still applies for this visit.
    }
  });
};
