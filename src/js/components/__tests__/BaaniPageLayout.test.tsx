import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => '/shabad',
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock('@khalisfoundation/sikhi-ui', () => ({
  Icon: ({ name }: any) => <span data-testid={`icon-${name}`} />,
  PrimaryButton: ({ children, className, onClick, 'aria-label': ariaLabel }: any) => (
    <button type="button" className={className} onClick={onClick} aria-label={ariaLabel}>
      {children}
    </button>
  ),
  SideNav: ({ items, onSelect, activeKey }: any) => (
    <nav data-testid="side-nav">
      {items.map((it: any) => (
        <button
          key={it.key}
          data-testid={`rail-${it.key}`}
          data-active={it.key === activeKey}
          onClick={() => onSelect(it.key)}
        >
          {it.label}
        </button>
      ))}
    </nav>
  ),
  useIsMobile: () => false,
  useEventListener: () => undefined,
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}));

jest.mock('@/pages/SundarGutka/SundarGutkaSidePanel', () => ({
  SundarGutkaSidePanel: () => <div data-testid="sundar-gutka-side-panel" />,
}));
jest.mock('@/pages/BaniIndex/BaniIndexSidePanel', () => ({
  BaniIndexSidePanel: () => <div data-testid="bani-index-side-panel" />,
}));

jest.mock('@/components/AutoScrollControl', () => {
  const AutoScrollControl = () => <div data-testid="auto-scroll-control" />;
  return AutoScrollControl;
});
jest.mock('@/components/ReviewTranslationsBanner', () => {
  const ReviewTranslationsBanner = () => <div data-testid="review-translations-banner" />;
  return ReviewTranslationsBanner;
});

jest.mock('@/components/Search/SearchSidePanel', () => {
  const SearchSidePanel = () => <div data-testid="search-side-panel" />;
  return SearchSidePanel;
});
jest.mock('@/components/ShabadSettings', () => ({
  ShabadSettings: () => <div data-testid="shabad-settings" />,
  Meanings: () => <div data-testid="meanings" />,
  Display: () => <div data-testid="display" />,
  ReadingMode: () => <div data-testid="reading-mode" />,
  AudioControls: () => <div data-testid="audio-controls" />,
  Others: () => <div data-testid="others" />,
}));
jest.mock('@/components/ShabadMeta', () => {
  const ShabadMeta = () => <div data-testid="shabad-meta" />;
  return ShabadMeta;
});
jest.mock('@/components/SettingsPanel', () => {
  const SettingsPanel = () => <div data-testid="settings-panel" />;
  return SettingsPanel;
});
jest.mock('@/components/ProgressBar', () => {
  const ProgressBar = () => <div data-testid="progress-bar" />;
  return ProgressBar;
});
jest.mock('@/hooks', () => ({
  ShabadProvider: ({ children }: any) => <div data-testid="shabad-provider">{children}</div>,
  useImmersiveReading: jest.fn(),
}));

import BaaniPageLayout from '../BaaniPageLayout';
import { DesktopPageContext } from '@/util/desktop-page';

const mockStore = configureStore([]);

const renderLayout = (props: any = {}, stateOverrides: any = {}) => {
  const store = mockStore({
    isSearchPanelOpen: false,
    ...stateOverrides,
  });
  const result = render(
    <Provider store={store}>
      <BaaniPageLayout {...props}>
        <div data-testid="children">Content</div>
      </BaaniPageLayout>
    </Provider>
  );
  return { ...result, store };
};

describe('BaaniPageLayout', () => {
  it('renders ShabadProvider wrapping content', () => {
    renderLayout();
    expect(screen.getByTestId('shabad-provider')).toBeInTheDocument();
  });

  it('renders SearchSidePanel', () => {
    renderLayout();
    expect(screen.getByTestId('search-side-panel')).toBeInTheDocument();
  });

  it('renders ShabadSettings', () => {
    renderLayout();
    expect(screen.getByTestId('shabad-settings')).toBeInTheDocument();
  });

  it('renders ShabadMeta by default', () => {
    renderLayout();
    expect(screen.getByTestId('shabad-meta')).toBeInTheDocument();
  });

  it('hides ShabadMeta when showMeta is false', () => {
    renderLayout({ showMeta: false });
    expect(screen.queryByTestId('shabad-meta')).not.toBeInTheDocument();
  });

  it('sizes the reading column from the Width display setting', () => {
    const { container } = renderLayout({}, { shabadWidth: 'wide' });
    expect(container.querySelector('.shabad-page-content')).toHaveClass(
      'shabad-page-content--wide',
    );
  });

  it('renders children inside content viewer', () => {
    renderLayout();
    expect(screen.getByTestId('children')).toBeInTheDocument();
    expect(screen.getByText('Content')).toBeInTheDocument();
  });

  it('renders the side-nav rail with all panel items', () => {
    renderLayout();
    expect(screen.getByTestId('side-nav')).toBeInTheDocument();
    ['search', 'khalis-ai', 'gutka', 'index'].forEach((key) => {
      expect(screen.getByTestId(`rail-${key}`)).toBeInTheDocument();
    });
  });

  it('opens a random shabad from the rail item below Index', () => {
    mockPush.mockClear();
    const { store } = renderLayout();
    const keys = screen.getAllByTestId(/^rail-/).map((el) => el.dataset.testid);
    expect(keys.indexOf('rail-random')).toBe(keys.indexOf('rail-index') + 1);

    store.clearActions();
    fireEvent.click(screen.getByTestId('rail-random'));

    expect(mockPush).toHaveBeenCalledWith('/random');
    // It goes to a page rather than opening a side panel.
    expect(store.getActions().map((a: { type: string }) => a.type)).not.toContain('search/setRailSidePanel');
  });

  it('hides the Multi View rail item when Multi View is empty', () => {
    renderLayout();
    expect(screen.queryByTestId('rail-multi-view')).not.toBeInTheDocument();
  });

  it('shows the Multi View rail item once shabads/banis have been added', () => {
    renderLayout({}, { multipleShabads: [{ type: 'shabad', id: 1, shabadId: 100 }] });
    expect(screen.getByTestId('rail-multi-view')).toBeInTheDocument();
  });

  it('opens the Multi View panel when its rail item is clicked', () => {
    const { store } = renderLayout(
      {},
      { multipleShabads: [{ type: 'shabad', id: 1, shabadId: 100 }] },
    );
    fireEvent.click(screen.getByTestId('rail-multi-view'));
    expect(store.getActions()).toContainEqual({
      type: 'SET_MULTI_VIEW_PANEL',
      payload: true,
    });
  });

  it('opens Khalis AI from the rail in the split layout, at the Search panel width', () => {
    const { store } = renderLayout();
    fireEvent.click(screen.getByTestId('rail-khalis-ai'));
    const actions = store.getActions();
    // Mount resets the layout to 'full' (a fresh page start); the rail click
    // must land on 'split' after that, so it's the last word. Full-width is
    // reserved for the home-page ask flow.
    const layouts = actions
      .filter((a: any) => a.type === 'search/setKhalisAiLayout')
      .map((a: any) => a.payload);
    expect(layouts[layouts.length - 1]).toBe('split');
    expect(actions).toContainEqual({ type: 'search/setSearchTabIndex', payload: 1 });
  });

  it('renders the Gutka panel when railSidePanel is gutka', () => {
    renderLayout({}, { search: { railSidePanel: 'gutka' } });
    expect(screen.getByTestId('sundar-gutka-side-panel')).toBeInTheDocument();
  });

  it('renders the Index panel when railSidePanel is index', () => {
    renderLayout({}, { search: { railSidePanel: 'index' } });
    expect(screen.getByTestId('bani-index-side-panel')).toBeInTheDocument();
  });

  // The close button lives here (in BaaniPageLayout) rather than inside
  // SundarGutkaSidePanel/BaniIndexSidePanel, so it can sit outside
  // .rail-side-panel__clip and float past the panel's edge — see
  // _rail-side-panel.scss.
  it('dispatches setRailSidePanel(null) when the Gutka panel close button is clicked', () => {
    const { container, store } = renderLayout({}, { search: { railSidePanel: 'gutka' } });
    const closeBtn = container.querySelector('.rail-side-panel--gutka .rail-side-panel__close');
    expect(closeBtn).toBeInTheDocument();
    fireEvent.click(closeBtn as Element);
    expect(store.getActions()).toContainEqual({ type: 'search/setRailSidePanel', payload: null });
  });

  it('dispatches setRailSidePanel(null) when the Index panel close button is clicked', () => {
    const { container, store } = renderLayout({}, { search: { railSidePanel: 'index' } });
    const closeBtn = container.querySelector('.rail-side-panel--index .rail-side-panel__close');
    expect(closeBtn).toBeInTheDocument();
    fireEvent.click(closeBtn as Element);
    expect(store.getActions()).toContainEqual({ type: 'search/setRailSidePanel', payload: null });
  });

  it('renders SettingsPanel', () => {
    renderLayout();
    expect(screen.getByTestId('settings-panel')).toBeInTheDocument();
  });

  it('renders ProgressBar', () => {
    renderLayout();
    expect(screen.getByTestId('progress-bar')).toBeInTheDocument();
  });
});

describe('BaaniPageLayout on the pages the desktop app serves', () => {
  it('shows the reading, without the rail, search, Gutka or Index', () => {
    render(
      <Provider store={mockStore({ isSearchPanelOpen: false })}>
        <DesktopPageContext.Provider value>
          <BaaniPageLayout>
            <div data-testid="children">Content</div>
          </BaaniPageLayout>
        </DesktopPageContext.Provider>
      </Provider>,
    );
    expect(screen.getByTestId('children')).toHaveTextContent('Content');
    expect(screen.getByTestId('shabad-settings')).toBeInTheDocument();
    expect(screen.queryByTestId('side-nav')).not.toBeInTheDocument();
    expect(screen.queryByTestId('search-side-panel')).not.toBeInTheDocument();
    expect(screen.queryByTestId('sundar-gutka-side-panel')).not.toBeInTheDocument();
    expect(screen.queryByTestId('bani-index-side-panel')).not.toBeInTheDocument();
  });
});
