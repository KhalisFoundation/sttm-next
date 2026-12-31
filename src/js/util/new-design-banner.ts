import { getBooleanFromLocalStorage, saveToLocalStorage } from '@/util/localstorage';

const NEW_DESIGN_BANNER_DISMISSED_KEY = 'newDesignBannerDismissed';

// The "new design" banner (a popup on the home page) advertises the same
// Give feedback / Go back to old version links that the footer also carries as
// a permanent fallback. While the banner is on screen we hide the footer copy
// so the pair isn't shown twice. This tiny store lets the footer react to the
// banner mounting / being dismissed without the two sharing a React subtree.
let visible = false;
const listeners = new Set<(v: boolean) => void>();

export const isNewDesignBannerVisible = () => visible;

export const setNewDesignBannerVisible = (next: boolean) => {
  if (visible === next) return;
  visible = next;
  listeners.forEach((fn) => fn(visible));
};

/** Subscribe to visibility changes. The callback fires once immediately with
 *  the current value. Returns an unsubscribe function. */
export const subscribeNewDesignBannerVisibility = (fn: (v: boolean) => void) => {
  listeners.add(fn);
  fn(visible);
  return () => {
    listeners.delete(fn);
  };
};

export const isNewDesignBannerDismissed = () =>
  getBooleanFromLocalStorage(NEW_DESIGN_BANNER_DISMISSED_KEY, false);

export const dismissNewDesignBanner = () => {
  saveToLocalStorage(NEW_DESIGN_BANNER_DISMISSED_KEY, true);
};
