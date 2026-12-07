import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('react-hotkeys', () => ({
  configure: jest.fn(),
  GlobalHotKeys: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="global-hotkeys">{children}</div>
  ),
}));

jest.mock('@/components/AppSidebar', () => ({
  AppSidebar: () => <nav data-testid="app-sidebar" />,
}));

jest.mock('@/components/Notifier', () => ({
  Notifier: () => <div data-testid="notifier" />,
}));

jest.mock('@/Shortcuts', () => ({
  GlobalHandlers: {},
  GlobalShortcuts: {},
}));

import { configure } from 'react-hotkeys';
import { AppShell } from '../AppShell';

describe('AppShell', () => {
  it('sets up the keyboard shortcuts the way every page used to', () => {
    expect(configure).toHaveBeenCalledWith({
      defaultKeyEvent: 'keydown',
      defaultComponent: 'div',
      ignoreTags: ['input', 'dialog', 'textarea'],
      defaultTabIndex: -1,
    });
  });

  it('puts the page in the main content, with the notifier, beside the sidebar', () => {
    const { container } = render(
      <AppShell>
        <main>Page content</main>
      </AppShell>
    );
    const root = container.querySelector('#app-root');
    expect(root).toBeInTheDocument();
    const main = root?.querySelector('.app-main-content');
    expect(main).toContainElement(screen.getByText('Page content'));
    expect(main).toContainElement(screen.getByTestId('notifier'));
    expect(main).not.toContainElement(screen.getByTestId('app-sidebar'));
    expect(screen.getByTestId('global-hotkeys')).toContainElement(screen.getByTestId('app-sidebar'));
  });
});
