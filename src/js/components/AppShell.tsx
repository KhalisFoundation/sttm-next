'use client';

import React from 'react';
import { GlobalHotKeys, configure, type KeyMap } from 'react-hotkeys';
import { AppSidebar } from '@/components/AppSidebar';
import { Notifier } from '@/components/Notifier';
import { GlobalHandlers, GlobalShortcuts } from '@/Shortcuts';

configure({
  defaultKeyEvent: 'keydown',
  defaultComponent: 'div',
  ignoreTags: ['input', 'dialog', 'textarea'],
  defaultTabIndex: -1,
});

// The frame around every page: the global keyboard shortcuts, the error
// notifier and the nav sidebar. Rendered once by app/(shell)/layout.tsx, so it
// stays mounted while the reader moves between pages; each page renders only
// its own Layout and content inside it.
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div id="app-root">
      <GlobalHotKeys keyMap={GlobalShortcuts as unknown as KeyMap} handlers={GlobalHandlers}>
        <div className="app-main-content">
          {children}
          <Notifier />
        </div>
        <AppSidebar />
      </GlobalHotKeys>
    </div>
  );
}
