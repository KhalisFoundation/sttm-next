'use client';

// The Bani Controller as the desktop app serves it to phones on its Wi-Fi
// (app/control/page.desktop.tsx). Only the page itself, the connection chip
// and the theme switch: none of the site's header, menu, sign-in, sidebar or
// footer, which lead to pages the desktop doesn't have.

import React from 'react';
import dynamic from 'next/dynamic';
import { useSelector } from 'react-redux';
import { configure } from 'react-hotkeys';
import { SttmMark, useTheme } from '@khalisfoundation/sikhi-ui';
import ThemeBridge from './ThemeBridge';
import { Notifier } from './Notifier';
import { ThemeToggleButton } from './ThemeToggleButton';
import { BaniControllerPlayer } from './BaniControllerPlayer';
import { DesktopPageContext } from '@/util/desktop-page';

// Same as the site's page (NextWebController).
configure({
  defaultKeyEvent: 'keydown',
  defaultComponent: 'div',
  ignoreTags: ['input', 'dialog', 'textarea'],
  defaultTabIndex: -1,
});

const WebControllerPage = dynamic(() => import('@/pages/WebController'), { ssr: false, loading: () => null });

export const DesktopPage: React.FC = () => {
  const { resolvedThemeKey } = useTheme();
  const namespace = useSelector(
    (state: { controller?: { namespaceString: string } }) => state.controller?.namespaceString || ''
  );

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
                {namespace && <BaniControllerPlayer namespaceString={namespace} />}
              </div>
              <div className="header-section header-section--right">
                <ThemeToggleButton />
              </div>
            </div>
            <WebControllerPage namespaceString="" />
          </div>
        </div>
        <Notifier />
      </div>
    </div>
    </DesktopPageContext.Provider>
  );
};
