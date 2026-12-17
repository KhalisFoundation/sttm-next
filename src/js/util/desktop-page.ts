import { createContext, useContext } from 'react';

/**
 * True inside the pages the desktop app serves to phones on its Wi-Fi
 * (DesktopPage.tsx): shared components leave out the site's tools there —
 * search, Khalis AI, Gutka, favourites, share and the like — which need the
 * internet, sign-in or pages the desktop doesn't have.
 */
export const DesktopPageContext = createContext(false);

export const useIsDesktopPage = (): boolean => useContext(DesktopPageContext);
