'use client';

// The Bani Controller or Sangat Sync as the desktop app serves them to phones
// on its Wi-Fi (app/*/page.desktop.tsx). Only the page itself, the connection
// chip and the theme switch: none of the site's header, menu, sign-in,
// sidebar or footer, which lead to pages the desktop doesn't have.

import React from 'react';
import dynamic from 'next/dynamic';
import { useSelector } from 'react-redux';
import { configure } from 'react-hotkeys';
import { SttmMark, useTheme } from '@khalisfoundation/sikhi-ui';
import ThemeBridge from './ThemeBridge';
import { Notifier } from './Notifier';
import { ThemeToggleButton } from './ThemeToggleButton';
import { BaniControllerPlayer } from './BaniControllerPlayer';
import { SyncPlayer } from './SyncPlayer';
import { DesktopPageContext } from '@/util/desktop-page';

// Same as the site's pages (NextWebController, NextSync).
configure({
  defaultKeyEvent: 'keydown',
  defaultComponent: 'div',
  ignoreTags: ['input', 'dialog', 'textarea'],
  defaultTabIndex: -1,
});

const WebControllerPage = dynamic(() => import('@/pages/WebController'), { ssr: false, loading: () => null });
const Sync = dynamic(() => import('@/pages/Sync'), { ssr: false, loading: () => null });

interface DesktopPageProps {
  page: 'controller' | 'sync';
}

export const DesktopPage: React.FC<DesktopPageProps> = ({ page }) => {
  const { resolvedThemeKey } = useTheme();
  const controllerNamespace = useSelector(
    (state: { controller?: { namespaceString: string } }) => state.controller?.namespaceString || ''
  );
  const syncNamespace = useSelector(
    (state: { sync?: { namespaceString: string } }) => state.sync?.namespaceString || ''
  );
  const namespace = page === 'controller' ? controllerNamespace : syncNamespace;

  return (
    <DesktopPageContext.Provider value>
    <div id="app-root">
      <div className="app-main-content">
        <div className="layout">
          <div className="layout__main">
            <ThemeBridge />
            <div id="nav-bar" className={`header no-select ${namespace ? 'header--controller' : ''}`}>
              <span className="header-logo">
                <SttmMark
                  theme={resolvedThemeKey.includes('dark') ? 'dark' : 'light'}
                  width={36}
                  height={36}
                  className="sttm-mark-logo"
                />
              </span>
              <div className="header-search">
                {namespace && page === 'controller' && <BaniControllerPlayer namespaceString={namespace} />}
                {namespace && page === 'sync' && <SyncPlayer namespaceString={namespace} />}
              </div>
              <div className="header-section header-section--right">
                <ThemeToggleButton />
              </div>
            </div>
            {page === 'controller' ? <WebControllerPage namespaceString="" /> : <Sync />}
          </div>
        </div>
        <Notifier />
      </div>
    </div>
    </DesktopPageContext.Provider>
  );
};
