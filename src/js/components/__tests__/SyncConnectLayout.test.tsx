import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@khalisfoundation/sikhi-ui', () => ({
  FatehTabs: ({ children, index, className }: any) => (
    <div data-testid="fateh-tabs" data-index={index} className={className}>{children}</div>
  ),
  FatehTabList: ({ children, variant }: any) => <div data-testid="tab-list" data-variant={variant}>{children}</div>,
  FatehTab: ({ children }: any) => <div data-testid="tab">{children}</div>,
}));

jest.mock('next/link', () => {
  const Link = ({ children, href, className }: any) => <a href={href} className={className}>{children}</a>;
  return Link;
});

jest.mock('@/routes', () => ({
  ROUTES: { SYNC: '/sync', CONTROLLER: '/control' },
}));

import { SyncConnectLayout } from '../SyncConnectLayout';
import { DesktopPageContext } from '@/util/desktop-page';

describe('SyncConnectLayout', () => {
  it('renders title and description', () => {
    const { container } = render(
      <SyncConnectLayout activeTab="sync" title="My Title" description="Follow along">
        <div>child</div>
      </SyncConnectLayout>
    );
    expect(container.textContent).toContain('My Title');
    expect(screen.getByText('Follow along')).toBeInTheDocument();
  });

  it('renders subtitle when provided', () => {
    render(
      <SyncConnectLayout activeTab="sync" title="T" subtitle="- Sub" description="D">
        <div />
      </SyncConnectLayout>
    );
    expect(screen.getByText('- Sub')).toBeInTheDocument();
  });

  it('renders tab list with Sangat Sync and Bani Controller tabs linking to routes', () => {
    render(
      <SyncConnectLayout activeTab="sync" title="T" description="D">
        <div />
      </SyncConnectLayout>
    );
    const syncLink = screen.getByText('Sangat Sync').closest('a');
    const controllerLink = screen.getByText('Bani Controller').closest('a');
    expect(syncLink?.getAttribute('href')).toBe('/sync');
    expect(controllerLink?.getAttribute('href')).toBe('/control');
  });

  it('sets active tab index to 0 when activeTab is sync', () => {
    render(
      <SyncConnectLayout activeTab="sync" title="T" description="D">
        <div />
      </SyncConnectLayout>
    );
    expect(screen.getByTestId('fateh-tabs').getAttribute('data-index')).toBe('0');
  });

  it('sets active tab index to 1 when activeTab is controller', () => {
    render(
      <SyncConnectLayout activeTab="controller" title="T" description="D">
        <div />
      </SyncConnectLayout>
    );
    expect(screen.getByTestId('fateh-tabs').getAttribute('data-index')).toBe('1');
  });

  it('renders children', () => {
    render(
      <SyncConnectLayout activeTab="sync" title="T" description="D">
        <div data-testid="child">content</div>
      </SyncConnectLayout>
    );
    expect(screen.getByTestId('child')).toBeInTheDocument();
  });

  it('has no tabs on the page the desktop serves, which is only the Bani Controller', () => {
    render(
      <DesktopPageContext.Provider value>
        <SyncConnectLayout activeTab="controller" title="T" description="D">
          <div />
        </SyncConnectLayout>
      </DesktopPageContext.Provider>
    );
    expect(screen.queryByText('Sangat Sync')).not.toBeInTheDocument();
    expect(screen.queryByText('Bani Controller')).not.toBeInTheDocument();
  });
});
