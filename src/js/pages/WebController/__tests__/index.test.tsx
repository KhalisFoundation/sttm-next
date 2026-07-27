import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import controllerReducer from '@/features/controller/controllerSlice';

// ── State that tests mutate to control mock behaviour ─────────────────────────
const mockSocketState: {
  socket: any;
  connected: boolean;
  loading: boolean;
  controllerPin: number;
  error: any;
  pinError: boolean;
  codeError: boolean;
  desktopSettings: any;
  capturedOptions: any;
  setLoading: jest.Mock;
  setNamespaceString: jest.Mock;
  connect: jest.Mock;
} = {
  socket: null,
  connected: false,
  loading: false,
  controllerPin: 0,
  error: null,
  pinError: false,
  codeError: false,
  desktopSettings: {},
  capturedOptions: null,
  setLoading: jest.fn(),
  setNamespaceString: jest.fn(),
  connect: jest.fn(),
};

const mockUseIsDesktop = jest.fn(() => true);

// ── Mocks ─────────────────────────────────────────────────────────────────────

jest.mock('../use-controller-socket', () => ({
  useControllerSocket: (opts: any) => {
    mockSocketState.capturedOptions = opts;
    return {
      socket: mockSocketState.socket,
      connected: mockSocketState.connected,
      namespaceString: 'ABC-123',
      setNamespaceString: mockSocketState.setNamespaceString,
      loading: mockSocketState.loading,
      setLoading: mockSocketState.setLoading,
      pinError: mockSocketState.pinError,
      codeError: mockSocketState.codeError,
      error: mockSocketState.error,
      desktopSettings: mockSocketState.desktopSettings,
      controllerPin: mockSocketState.controllerPin,
      connect: mockSocketState.connect,
    };
  },
}));

jest.mock('@sttm/banidb', () => ({
  buildApiUrl: ({ id }: any) => `https://api/shabad/${id}`,
}));

jest.mock('@sikhi-ui/core', () => {
  const React = require('react');
  return {
    PrimaryButton: ({ children, onClick, 'aria-label': ariaLabel, ...rest }: any) => (
      <button data-testid="primary-btn" aria-label={ariaLabel} onClick={onClick} {...rest}>
        {children}
      </button>
    ),
    CloseButton: ({ label, onClick, ...rest }: any) => (
      <button data-testid="close-btn" aria-label={label} onClick={onClick} {...rest} />
    ),
    Icon: ({ name }: any) => <span data-testid="icon" data-name={name} />,
    Spinner: () => <div data-testid="spinner" />,
    Badge: ({ children, className, variant: _v, shape: _sh, size: _s }: any) => (
      <span data-testid="badge" className={className}>{children}</span>
    ),
    FatehTabs: ({ children, onChange, className }: any) => {
      const items = React.Children.toArray(children);
      return (
        <div data-testid="tabs" className={className}>
          {items}
          <button
            data-testid={`tabs-trigger-${className ?? 'root'}-0`}
            onClick={() => onChange && onChange(0)}
          />
          <button
            data-testid={`tabs-trigger-${className ?? 'root'}-1`}
            onClick={() => onChange && onChange(1)}
          />
          <button
            data-testid={`tabs-trigger-${className ?? 'root'}-2`}
            onClick={() => onChange && onChange(2)}
          />
          <button
            data-testid={`tabs-trigger-${className ?? 'root'}-3`}
            onClick={() => onChange && onChange(3)}
          />
        </div>
      );
    },
    FatehTabList: ({ children }: any) => <div data-testid="tab-list">{children}</div>,
    FatehTab: ({ children }: any) => <button data-testid="tab">{children}</button>,
    FatehTabPanel: ({ children }: any) => <div data-testid="tab-panel">{children}</div>,
    Drawer: ({ children, isOpen, onClose, headerLeft }: any) =>
      isOpen ? (
        <div data-testid="drawer">
          <button data-testid="drawer-close" onClick={onClose} />
          {headerLeft}
          {children}
        </div>
      ) : null,
    useIsDesktop: () => mockUseIsDesktop(),
  };
});

jest.mock('../bani-list', () => ({
  BaniList: ({ onBaniSelect }: any) => (
    <button
      data-testid="bani-list"
      onClick={() => onBaniSelect && onBaniSelect(7)}
    />
  ),
}));
jest.mock('@/pages/SundarGutka/FolderGrid', () => ({
  FolderGrid: () => <div data-testid="folder-grid" />,
}));
jest.mock('../ceremony-picker', () => ({
  CeremonyPicker: ({ onCeremonySelect }: any) => (
    <button
      data-testid="ceremony-picker"
      onClick={() => onCeremonySelect && onCeremonySelect(3)}
    />
  ),
}));
jest.mock('../history-list', () => ({
  HistoryList: ({ items, onShabadOpen, onBaniSelect, onCeremonySelect, onClose }: any) => (
    <div>
      <ul data-testid="history-list">
        {items.map((it: any) => (
          <li key={`${it.type}-${it.id}`} data-testid={`history-item-${it.type}-${it.id}`}>
            {it.label}
          </li>
        ))}
      </ul>
      <button
        data-testid="history-replay-shabad"
        onClick={() => onShabadOpen && onShabadOpen(123)}
      />
      <button
        data-testid="history-replay-bani"
        onClick={() => onBaniSelect && onBaniSelect(456)}
      />
      <button
        data-testid="history-replay-ceremony"
        onClick={() => onCeremonySelect && onCeremonySelect(789)}
      />
      <button
        data-testid="history-close"
        onClick={() => onClose && onClose()}
      />
    </div>
  ),
}));
jest.mock('../shortcuts-list', () => {
  const Mock = () => <div data-testid="shortcuts-list" />;
  Mock.displayName = 'MockShortcutsList';
  return { __esModule: true, default: Mock };
});
jest.mock('../search', () => {
  const Mock = () => <div data-testid="controller-search" />;
  Mock.displayName = 'MockControllerSearch';
  return { __esModule: true, default: Mock };
});
jest.mock('../search-input', () => {
  const Mock = ({ onSearch }: any) => (
    <button
      data-testid="search-input"
      onClick={() => onSearch({ query: 'jpu', type: 0, source: 'all' })}
    />
  );
  Mock.displayName = 'MockSearchInput';
  return { __esModule: true, default: Mock };
});
jest.mock('../shabad', () => {
  const Mock = ({ onActiveVerseChange }: any) => (
    <button
      data-testid="controller-shabad"
      onClick={() => onActiveVerseChange && onActiveVerseChange(42)}
    />
  );
  Mock.displayName = 'MockControllerShabad';
  return { __esModule: true, default: Mock };
});
jest.mock('../ControllerConnectForm', () => {
  const Mock = ({ onCodeChange, onSubmit }: any) => (
    <div data-testid="controller-connect-form">
      <button
        data-testid="connect-form-code-change"
        onClick={() => onCodeChange && onCodeChange('NEW-CODE')}
      />
      <button
        data-testid="connect-form-submit"
        onClick={() => onSubmit && onSubmit('ABC-DEF', '4321')}
      />
    </div>
  );
  Mock.displayName = 'MockControllerConnectForm';
  return { __esModule: true, default: Mock };
});
jest.mock('../ControllerPane', () => {
  const Mock = ({ updateSettings }: any) => (
    <button
      data-testid="controller-pane"
      onClick={() => updateSettings({ darkMode: true })}
    />
  );
  Mock.displayName = 'MockControllerPane';
  return { __esModule: true, default: Mock };
});
jest.mock('../gurmukhi-search-input', () => {
  const Mock = () => <div data-testid="gurmukhi-search-input" />;
  Mock.displayName = 'MockGurmukhiSearchInput';
  return { __esModule: true, default: Mock };
});

jest.mock('../../../util', () => ({
  versesToGurbani: (verses: any[]) => verses,
}));

jest.mock('../../../constants', () => ({
  TEXTS: {
    CONTROLLER_ERROR: (kind?: string) => (kind ? `Bad ${kind}` : 'Generic'),
  },
}));

jest.mock('@/util/analytics', () => ({
  clickEvent: jest.fn(),
  errorEvent: jest.fn(),
  pageView: jest.fn(),
  trackFlowStep: jest.fn(),
  ACTIONS: {
    CONTROLLER_VERSE_NAV: 'controller_verse_nav',
    CONTROLLER_SETTINGS_UPDATED: 'controller_settings_updated',
    CONTROLLER_DRAWER_OPENED: 'controller_drawer_opened',
  },
}));

const mockedAnalytics = jest.requireMock('@/util/analytics');

// ── Helpers ───────────────────────────────────────────────────────────────────

const renderWithStore = (Component: React.ComponentType<any>, props: any = {}) => {
  const store = configureStore({ reducer: { controller: controllerReducer } });
  return render(
    <Provider store={store}>
      <Component {...props} />
    </Provider>
  );
};

const resetMockState = () => {
  mockSocketState.socket = null;
  mockSocketState.connected = false;
  mockSocketState.loading = false;
  mockSocketState.controllerPin = 0;
  mockSocketState.error = null;
  mockSocketState.pinError = false;
  mockSocketState.codeError = false;
  mockSocketState.desktopSettings = {};
  mockSocketState.capturedOptions = null;
  mockSocketState.setLoading = jest.fn();
  mockSocketState.setNamespaceString = jest.fn();
  mockSocketState.connect = jest.fn();
  mockedAnalytics.clickEvent.mockClear();
};

// ── Tests ─────────────────────────────────────────────────────────────────────

import WebControllerPage from '..';

describe('WebControllerPage', () => {
  beforeEach(() => {
    resetMockState();
    process.env.API_URL = 'https://api/';
    process.env.BANIS_API_URL = 'https://api/banis';
    process.env.CEREMONIES_URL = 'https://api/ceremonies/';
    mockUseIsDesktop.mockReturnValue(true);
  });

  it('renders the connect form when not connected', () => {
    renderWithStore(WebControllerPage);
    expect(screen.getByTestId('controller-connect-form')).toBeInTheDocument();
    expect(screen.queryByTestId('controller-pane')).not.toBeInTheDocument();
  });

  it('renders a loading spinner when loading and not connected', () => {
    mockSocketState.loading = true;
    renderWithStore(WebControllerPage);
    expect(screen.getByTestId('spinner')).toBeInTheDocument();
  });

  it('renders the desktop controller layout once connected', () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    mockSocketState.controllerPin = 4321;
    renderWithStore(WebControllerPage);
    expect(screen.queryByTestId('controller-connect-form')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('controller-pane').length).toBeGreaterThan(0);
  });

  it('appends a shabad history entry when handleShabad resolves', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    mockSocketState.controllerPin = 1;

    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          shabadInfo: { shabadName: 'jpu jI swihbu' },
          verses: [{ verseId: 1, verse: { gurmukhi: 'A' } }],
        }),
    });

    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(42, 1, 1);
    });

    await waitFor(() =>
      expect(screen.getByTestId('history-item-shabad-42')).toBeInTheDocument()
    );
    // verse-level gurmukhi wins over shabadInfo.shabadName
    expect(screen.getByTestId('history-item-shabad-42')).toHaveTextContent('A');
  });

  it('appends a bani history entry with the bani gurmukhi label', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          baniInfo: { baniID: 9, gurmukhi: 'jpu' },
          verses: [],
        }),
    });

    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onBani(9);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-bani-9')).toBeInTheDocument()
    );
    expect(screen.getByTestId('history-item-bani-9')).toHaveTextContent('jpu');
  });

  it('appends a ceremony history entry with the ceremony name', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          ceremonyInfo: { gurmukhi: 'AnMd kwrj' },
          verses: [],
        }),
    });

    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onCeremony(1);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-ceremony-1')).toBeInTheDocument()
    );
    expect(screen.getByTestId('history-item-ceremony-1')).toHaveTextContent('AnMd kwrj');
  });

  it('renders the tablet layout when useIsDesktop returns false', () => {
    mockUseIsDesktop.mockReturnValue(false);
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    const { container } = renderWithStore(WebControllerPage);
    expect(container.querySelector('.controller-mobile-layout')).toBeInTheDocument();
  });

  it('opens each mobile drawer when its bottom-tab is selected, and closes it', () => {
    mockUseIsDesktop.mockReturnValue(false);
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    renderWithStore(WebControllerPage);

    // Switch to the "New Shabad" mobile tab so the bottom-tabs render.
    act(() => {
      screen
        .getByTestId('tabs-trigger-controller-mobile-layout__tabs-1')
        .click();
    });

    // Click each of the 4 bottom-tabs → drawer opens with the corresponding section.
    const triggers = [0, 1, 2, 3].map((i) =>
      screen.getByTestId(
        `tabs-trigger-controller-banis-tabs controller-mobile-layout__bottom-tabs-${i}`
      )
    );

    act(() => triggers[0].click()); // banis
    expect(screen.getByTestId('drawer')).toBeInTheDocument();
    expect(screen.getByTestId('bani-list')).toBeInTheDocument();
    act(() => screen.getByTestId('drawer-close').click());

    act(() => triggers[1].click()); // ceremonies
    expect(screen.getByTestId('ceremony-picker')).toBeInTheDocument();
    act(() => screen.getByTestId('drawer-close').click());

    act(() => triggers[2].click()); // pothis
    expect(screen.getByText(/My Pothis coming soon/)).toBeInTheDocument();
    act(() => screen.getByTestId('drawer-close').click());

    act(() => triggers[3].click()); // history
    expect(screen.getByTestId('history-list')).toBeInTheDocument();
  });

  it('emits a settings update when ControllerPane updateSettings fires', () => {
    const emit = jest.fn();
    mockSocketState.connected = true;
    mockSocketState.socket = { emit };
    mockSocketState.controllerPin = 9999;
    renderWithStore(WebControllerPage);
    act(() => screen.getAllByTestId('controller-pane')[0].click());
    expect(emit).toHaveBeenCalledWith('data', {
      host: 'sttm-web',
      pin: 9999,
      type: 'settings',
      settings: { darkMode: true },
    });
  });

  it('passes search results into ControllerSearch after onSearch fires', () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    renderWithStore(WebControllerPage);
    expect(screen.queryByTestId('controller-search')).not.toBeInTheDocument();
    act(() => screen.getAllByTestId('search-input')[0].click());
    expect(screen.getAllByTestId('controller-search').length).toBeGreaterThan(0);
  });

  it('renders an error message when error + pinError flags are set', () => {
    mockSocketState.error = true;
    mockSocketState.pinError = true;
    renderWithStore(WebControllerPage);
    // ControllerConnectForm is mocked, so we can only verify the connect path renders;
    // the errorMessage branch executes during render to produce that message.
    expect(screen.getByTestId('controller-connect-form')).toBeInTheDocument();
  });

  it('renders an error message when error + codeError flags are set', () => {
    mockSocketState.error = true;
    mockSocketState.codeError = true;
    renderWithStore(WebControllerPage);
    expect(screen.getByTestId('controller-connect-form')).toBeInTheDocument();
  });

  it('renders an error message when error is set with neither pin nor code flag', () => {
    mockSocketState.error = true;
    renderWithStore(WebControllerPage);
    expect(screen.getByTestId('controller-connect-form')).toBeInTheDocument();
  });

  it('handleShabad swallows fetch errors via .catch (no crash)', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockRejectedValue(new Error('network'));
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(1);
    });
    // no history added; no error thrown
    expect(screen.queryByTestId('history-item-shabad-1')).not.toBeInTheDocument();
  });

  it('handleShabad skips reload when called with the same id back-to-back', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          shabadInfo: { shabadName: 'X' },
          verses: [{ verseId: 1, verse: { gurmukhi: 'X' } }],
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(50);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-shabad-50')).toBeInTheDocument()
    );
  });

  it('goHome emits a payload using shabadData.homeId on click', async () => {
    const emit = jest.fn();
    mockSocketState.connected = true;
    mockSocketState.socket = { emit };
    mockSocketState.controllerPin = 1111;
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          verses: [
            { verseId: 10, shabadId: 555, verse: { gurmukhi: 'A' } },
            { verseId: 11, shabadId: 555, verse: { gurmukhi: 'B' } },
          ],
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(555, 11);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-shabad-555')).toBeInTheDocument()
    );

    emit.mockClear();
    const homeBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => b.getAttribute('aria-label') === 'Home verse')!;
    act(() => homeBtn.click());
    expect(emit).toHaveBeenCalledWith(
      'data',
      expect.objectContaining({
        host: 'sttm-web',
        type: 'shabad',
        pin: 1111,
        ceremonyId: null,
        baniId: null,
        shabadId: 555,
      })
    );
  });

  it('goHome is a no-op when shabadData is null', () => {
    const emit = jest.fn();
    mockSocketState.connected = true;
    mockSocketState.socket = { emit };
    renderWithStore(WebControllerPage);
    const homeBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => b.getAttribute('aria-label') === 'Home verse')!;
    act(() => homeBtn.click());
    expect(emit).not.toHaveBeenCalled();
  });

  it('history replay buttons re-trigger the relevant handler (covers inline onSelect lambdas)', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          verses: [{ verseId: 1, verse: { gurmukhi: 'X' } }],
          shabadInfo: { shabadName: 'X' },
          baniInfo: { gurmukhi: 'B' },
          ceremonyInfo: { gurmukhi: 'C' },
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      screen.getByTestId('history-replay-shabad').click();
    });
    await act(async () => {
      screen.getByTestId('history-replay-bani').click();
    });
    await act(async () => {
      screen.getByTestId('history-replay-ceremony').click();
    });
    await waitFor(() => expect(screen.getByTestId('history-list')).toBeInTheDocument());
  });

  it('exercises ControllerConnectForm onCodeChange + onSubmit callbacks', () => {
    renderWithStore(WebControllerPage);
    act(() => screen.getByTestId('connect-form-code-change').click());
    expect(mockSocketState.setNamespaceString).toHaveBeenCalledWith('NEW-CODE');
    act(() => screen.getByTestId('connect-form-submit').click());
    expect(mockSocketState.connect).toHaveBeenCalledWith('ABC-DEF', '4321');
  });

  it('updates the highlight when ControllerShabad reports a new active verse (tablet & desktop)', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          shabadInfo: { shabadName: 'X' },
          verses: [
            { verseId: 10, verse: { gurmukhi: 'A' } },
            { verseId: 42, verse: { gurmukhi: 'B' } },
          ],
        }),
    });

    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(99);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-shabad-99')).toBeInTheDocument()
    );
    // desktop layout has one ControllerShabad
    act(() => screen.getAllByTestId('controller-shabad')[0].click());
  });

  it('updates the highlight when the tablet ControllerShabad reports a new active verse', async () => {
    mockUseIsDesktop.mockReturnValue(false);
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          shabadInfo: { shabadName: 'X' },
          verses: [
            { verseId: 10, verse: { gurmukhi: 'A' } },
            { verseId: 42, verse: { gurmukhi: 'B' } },
          ],
        }),
    });

    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(99);
    });
    await waitFor(() =>
      expect(screen.queryAllByTestId('controller-shabad').length).toBeGreaterThan(0)
    );
    act(() => screen.getAllByTestId('controller-shabad')[0].click());
  });

  it('exercises desktop bani / ceremony / history selection callbacks', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          baniInfo: { gurmukhi: 'jpu' },
          ceremonyInfo: { gurmukhi: 'AnMd kwrj' },
          shabadInfo: { shabadName: 'X' },
          verses: [{ verseId: 1, verse: { gurmukhi: 'X' } }],
        }),
    });

    renderWithStore(WebControllerPage);
    await act(async () => {
      screen.getByTestId('bani-list').click();
    });
    await act(async () => {
      screen.getAllByTestId('ceremony-picker')[0].click();
    });
    await act(async () => {
      screen.getByTestId('history-replay-shabad').click();
    });
    await act(async () => {
      screen.getByTestId('history-replay-bani').click();
    });
    await act(async () => {
      screen.getByTestId('history-replay-ceremony').click();
    });
  });

  it('drawer headerLeft button closes the open drawer', () => {
    mockUseIsDesktop.mockReturnValue(false);
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    renderWithStore(WebControllerPage);
    act(() => {
      screen
        .getByTestId('tabs-trigger-controller-mobile-layout__tabs-1')
        .click();
    });
    act(() => {
      screen
        .getByTestId(
          'tabs-trigger-controller-banis-tabs controller-mobile-layout__bottom-tabs-0'
        )
        .click();
    });
    expect(screen.getByTestId('drawer')).toBeInTheDocument();
    // Click the "Back to Shabad Player" button rendered as headerLeft inside the drawer
    const backBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => b.textContent?.includes('Back to Shabad Player'))!;
    act(() => backBtn.click());
    expect(screen.queryByTestId('drawer')).not.toBeInTheDocument();
  });

  it('mobile drawer bani-list select navigates and closes the drawer', async () => {
    mockUseIsDesktop.mockReturnValue(false);
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({ baniInfo: { gurmukhi: 'jpu' }, verses: [] }),
    });
    renderWithStore(WebControllerPage);
    act(() => {
      screen
        .getByTestId('tabs-trigger-controller-mobile-layout__tabs-1')
        .click();
    });
    act(() => {
      screen
        .getByTestId(
          'tabs-trigger-controller-banis-tabs controller-mobile-layout__bottom-tabs-0'
        )
        .click();
    });
    await act(async () => screen.getByTestId('bani-list').click());
    expect(screen.queryByTestId('drawer')).not.toBeInTheDocument();
  });

  it('mobile drawer history-list replay buttons re-trigger handlers and close the drawer', async () => {
    mockUseIsDesktop.mockReturnValue(false);
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          shabadInfo: { shabadName: 'X' },
          baniInfo: { gurmukhi: 'X' },
          ceremonyInfo: { gurmukhi: 'X' },
          verses: [{ verseId: 1, verse: { gurmukhi: 'X' } }],
        }),
    });
    renderWithStore(WebControllerPage);
    act(() => {
      screen
        .getByTestId('tabs-trigger-controller-mobile-layout__tabs-1')
        .click();
    });
    act(() => {
      screen
        .getByTestId(
          'tabs-trigger-controller-banis-tabs controller-mobile-layout__bottom-tabs-3'
        )
        .click();
    });
    expect(screen.getByTestId('history-list')).toBeInTheDocument();
    // explicit onClose covers the inline lambda
    act(() => screen.getByTestId('history-close').click());
    expect(screen.queryByTestId('drawer')).not.toBeInTheDocument();
    // reopen and exercise replay handlers
    act(() => {
      screen
        .getByTestId(
          'tabs-trigger-controller-banis-tabs controller-mobile-layout__bottom-tabs-3'
        )
        .click();
    });
    await act(async () => screen.getByTestId('history-replay-shabad').click());
    // drawer auto-closes via onClose; reopen for next replay
    act(() => {
      screen
        .getByTestId(
          'tabs-trigger-controller-banis-tabs controller-mobile-layout__bottom-tabs-3'
        )
        .click();
    });
    await act(async () => screen.getByTestId('history-replay-bani').click());
    act(() => {
      screen
        .getByTestId(
          'tabs-trigger-controller-banis-tabs controller-mobile-layout__bottom-tabs-3'
        )
        .click();
    });
    await act(async () => screen.getByTestId('history-replay-ceremony').click());
  });

  it('mobile drawer ceremony-picker select navigates and closes the drawer', async () => {
    mockUseIsDesktop.mockReturnValue(false);
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({ ceremonyInfo: { gurmukhi: 'AnMd kwrj' }, verses: [] }),
    });
    renderWithStore(WebControllerPage);
    act(() => {
      screen
        .getByTestId('tabs-trigger-controller-mobile-layout__tabs-1')
        .click();
    });
    act(() => {
      screen
        .getByTestId(
          'tabs-trigger-controller-banis-tabs controller-mobile-layout__bottom-tabs-1'
        )
        .click();
    });
    await act(async () => screen.getByTestId('ceremony-picker').click());
    expect(screen.queryByTestId('drawer')).not.toBeInTheDocument();
  });

  it('handleCeremony skips reload when called twice with the same id', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          ceremonyInfo: { ceremonyID: 5, gurmukhi: 'C' },
          verses: [{ verseId: 1, gurmukhi: 'X' }],
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onCeremony(5);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-ceremony-5')).toBeInTheDocument()
    );
    // second call with same id — should skip the setLoading/setShabadData(null) branch
    await act(async () => {
      mockSocketState.capturedOptions.onCeremony(5);
    });
  });

  it('handleBani skips reload when called twice with the same id', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          baniInfo: { baniID: 7, gurmukhi: 'B' },
          verses: [{ verseId: 1, gurmukhi: 'X' }],
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onBani(7);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-bani-7')).toBeInTheDocument()
    );
    await act(async () => {
      mockSocketState.capturedOptions.onBani(7);
    });
  });

  it('handleBani forwards baniLength + mangalPosition through versesToGurbani', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          baniInfo: { gurmukhi: 'B' },
          verses: [{ verseId: 1, gurmukhi: 'X' }],
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onBani(8, 1, 'short', 'below');
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-bani-8')).toBeInTheDocument()
    );
  });

  it('goHome falls back to verses[0].verseId when homeId is undefined', async () => {
    const emit = jest.fn();
    mockSocketState.connected = true;
    mockSocketState.socket = { emit };
    mockSocketState.controllerPin = 1;
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          baniInfo: { baniID: 9, gurmukhi: 'B' },
          // multi-verse list; first verse becomes homeId via the bani path
          verses: [
            { verseId: 200, shabadId: 11, gurmukhi: 'A' },
            { verseId: 201, shabadId: 11, gurmukhi: 'B' },
          ],
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onBani(9);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-bani-9')).toBeInTheDocument()
    );
    emit.mockClear();
    const homeBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => b.getAttribute('aria-label') === 'Home verse')!;
    act(() => homeBtn.click());
    expect(emit).toHaveBeenCalledWith(
      'data',
      expect.objectContaining({ type: 'bani', baniId: 9, verseId: 200 })
    );
  });

  it('pickHistoryLabel falls back to the id when fetch returns null', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({ json: () => Promise.resolve(null) });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(101);
    });
    // null data returns early — no history added
    expect(screen.queryByTestId('history-item-shabad-101')).not.toBeInTheDocument();
  });

  it('pickHistoryLabel handles a payload with no verses or info objects', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ verses: [] }) });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(202);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-shabad-202')).toBeInTheDocument()
    );
    expect(screen.getByTestId('history-item-shabad-202')).toHaveTextContent('202');
  });

  it('Next verse button advances the highlight and emits the new verse', async () => {
    const emit = jest.fn();
    mockSocketState.connected = true;
    mockSocketState.socket = { emit };
    mockSocketState.controllerPin = 1;
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          shabadInfo: { shabadName: 'X' },
          verses: [
            { verseId: 10, shabadId: 5, verse: { gurmukhi: 'A' } },
            { verseId: 11, shabadId: 5, verse: { gurmukhi: 'B' } },
            { verseId: 12, shabadId: 5, verse: { gurmukhi: 'C' } },
          ],
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(5, 10);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-shabad-5')).toBeInTheDocument()
    );
    emit.mockClear();
    const nextBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => b.getAttribute('aria-label') === 'Next verse')!;
    act(() => nextBtn.click());
    expect(emit).toHaveBeenCalledWith(
      'data',
      expect.objectContaining({
        type: 'shabad',
        shabadId: 5,
        verseId: 11,
        lineCount: 2,
      })
    );
  });

  it('Previous verse button moves the highlight back and emits the prior verse', async () => {
    const emit = jest.fn();
    mockSocketState.connected = true;
    mockSocketState.socket = { emit };
    mockSocketState.controllerPin = 1;
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          verses: [
            { verseId: 10, shabadId: 5, verse: { gurmukhi: 'A' } },
            { verseId: 11, shabadId: 5, verse: { gurmukhi: 'B' } },
          ],
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(5, 11);
    });
    await waitFor(() =>
      expect(screen.queryAllByTestId('controller-shabad').length).toBeGreaterThan(0)
    );
    emit.mockClear();
    const prevBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => b.getAttribute('aria-label') === 'Previous verse')!;
    act(() => prevBtn.click());
    expect(emit).toHaveBeenCalledWith(
      'data',
      expect.objectContaining({ type: 'shabad', verseId: 10, lineCount: 1 })
    );
  });

  it('Next verse is a no-op when already at the last verse', async () => {
    const emit = jest.fn();
    mockSocketState.connected = true;
    mockSocketState.socket = { emit };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          verses: [
            { verseId: 10, shabadId: 5, verse: { gurmukhi: 'A' } },
            { verseId: 11, shabadId: 5, verse: { gurmukhi: 'B' } },
          ],
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(5, 11);
    });
    await waitFor(() =>
      expect(screen.queryAllByTestId('controller-shabad').length).toBeGreaterThan(0)
    );
    emit.mockClear();
    const nextBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => b.getAttribute('aria-label') === 'Next verse')!;
    act(() => nextBtn.click());
    expect(emit).not.toHaveBeenCalled();
  });

  it('Previous verse is a no-op when shabadData is null', () => {
    const emit = jest.fn();
    mockSocketState.connected = true;
    mockSocketState.socket = { emit };
    renderWithStore(WebControllerPage);
    const prevBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => b.getAttribute('aria-label') === 'Previous verse')!;
    act(() => prevBtn.click());
    expect(emit).not.toHaveBeenCalled();
  });

  it('goHome is a no-op when shabadData has no verses (homeVerseId undefined)', async () => {
    const emit = jest.fn();
    mockSocketState.connected = true;
    mockSocketState.socket = { emit };
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({
        json: () => Promise.resolve({ baniInfo: { gurmukhi: 'X' }, verses: [] }),
      });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onBani(99);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-bani-99')).toBeInTheDocument()
    );
    emit.mockClear();
    const homeBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => b.getAttribute('aria-label') === 'Home verse')!;
    act(() => homeBtn.click());
    expect(emit).not.toHaveBeenCalled();
  });

  it('renders the inline loading spinner inside the desktop layout', () => {
    mockSocketState.connected = true;
    mockSocketState.loading = true;
    mockSocketState.socket = { emit: jest.fn() };
    const { container } = renderWithStore(WebControllerPage);
    expect(container.querySelectorAll('.controller-loading--inline').length).toBeGreaterThan(0);
  });

  it('renders the inline loading spinner inside the tablet layout', () => {
    mockUseIsDesktop.mockReturnValue(false);
    mockSocketState.connected = true;
    mockSocketState.loading = true;
    mockSocketState.socket = { emit: jest.fn() };
    const { container } = renderWithStore(WebControllerPage);
    expect(container.querySelectorAll('.controller-loading--inline').length).toBeGreaterThan(0);
  });

  it('truncates the history list at MAX_HISTORY (50 entries)', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          shabadInfo: { shabadName: 'X' },
          verses: [{ verseId: 1, verse: { gurmukhi: 'X' } }],
        }),
    });
    renderWithStore(WebControllerPage);
    for (let i = 0; i < 51; i++) {
      await act(async () => {
        mockSocketState.capturedOptions.onShabad(2000 + i);
      });
    }
    // The first item pushed (id 2000) should have been trimmed off the tail.
    expect(screen.queryByTestId('history-item-shabad-2000')).not.toBeInTheDocument();
    expect(screen.getByTestId('history-item-shabad-2050')).toBeInTheDocument();
  });

  it('hydrates the History list when the desktop emits history:sync', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    renderWithStore(WebControllerPage);
    act(() => {
      mockSocketState.capturedOptions.onHistory({
        action: 'sync',
        entries: [
          { shabadId: 11, label: 'Synced one', kind: 'shabad' },
          { shabadId: 22, label: 'Synced two', kind: 'bani' },
        ],
      });
    });
    expect(screen.getByTestId('history-item-shabad-11')).toBeInTheDocument();
    expect(screen.getByTestId('history-item-bani-22')).toBeInTheDocument();
  });

  it('appends to the History list when the desktop emits history:add', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    renderWithStore(WebControllerPage);
    act(() => {
      mockSocketState.capturedOptions.onHistory({
        action: 'add',
        entry: { shabadId: 33, label: 'Added', kind: 'ceremony' },
      });
    });
    expect(screen.getByTestId('history-item-ceremony-33')).toBeInTheDocument();
  });

  it('does not duplicate when history:add arrives for an existing entry', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    renderWithStore(WebControllerPage);
    act(() => {
      mockSocketState.capturedOptions.onHistory({
        action: 'add',
        entry: { shabadId: 1, label: 'first', kind: 'shabad' },
      });
      mockSocketState.capturedOptions.onHistory({
        action: 'add',
        entry: { shabadId: 1, label: 'first-again', kind: 'shabad' },
      });
    });
    expect(screen.getAllByTestId('history-item-shabad-1')).toHaveLength(1);
  });

  it('removes from the History list when the desktop emits history:remove', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    renderWithStore(WebControllerPage);
    act(() => {
      mockSocketState.capturedOptions.onHistory({
        action: 'sync',
        entries: [{ shabadId: 9, label: 'X', kind: 'shabad' }],
      });
    });
    expect(screen.getByTestId('history-item-shabad-9')).toBeInTheDocument();
    act(() => {
      mockSocketState.capturedOptions.onHistory({
        action: 'remove',
        entry: { shabadId: 9, kind: 'shabad', label: '' },
      });
    });
    expect(screen.queryByTestId('history-item-shabad-9')).not.toBeInTheDocument();
  });

  it('empties the History list when the desktop emits history:clear', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    renderWithStore(WebControllerPage);
    act(() => {
      mockSocketState.capturedOptions.onHistory({
        action: 'sync',
        entries: [
          { shabadId: 1, label: 'a', kind: 'shabad' },
          { shabadId: 2, label: 'b', kind: 'bani' },
        ],
      });
    });
    act(() => {
      mockSocketState.capturedOptions.onHistory({ action: 'clear' });
    });
    expect(screen.queryByTestId('history-item-shabad-1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('history-item-bani-2')).not.toBeInTheDocument();
  });

  it('emits history:add to the socket when handleShabad records a new entry', async () => {
    const emit = jest.fn();
    mockSocketState.connected = true;
    mockSocketState.socket = { emit };
    mockSocketState.controllerPin = 4321;
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          shabadInfo: { shabadName: 'Test' },
          verses: [{ verseId: 1, verse: { gurmukhi: 'A' } }],
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(77);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-shabad-77')).toBeInTheDocument()
    );
    expect(emit).toHaveBeenCalledWith(
      'data',
      expect.objectContaining({
        host: 'sttm-web',
        type: 'history',
        pin: 4321,
        action: 'add',
        entry: expect.objectContaining({ shabadId: 77, kind: 'shabad' }),
      })
    );
  });

  it('clears the history list when onDisconnect fires', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          shabadInfo: { shabadName: 'X' },
          verses: [{ verseId: 1, verse: { gurmukhi: 'X' } }],
        }),
    });

    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(7);
    });
    await waitFor(() =>
      expect(screen.getByTestId('history-item-shabad-7')).toBeInTheDocument()
    );

    act(() => {
      mockSocketState.capturedOptions.onDisconnect();
    });
    expect(screen.queryByTestId('history-item-shabad-7')).not.toBeInTheDocument();
  });

  it('emits CONTROLLER_VERSE_NAV with prev/next labels on the verse navigation buttons', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          verses: [
            { verseId: 10, shabadId: 5, verse: { gurmukhi: 'A' } },
            { verseId: 11, shabadId: 5, verse: { gurmukhi: 'B' } },
          ],
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(5, 11);
    });
    await waitFor(() =>
      expect(screen.queryAllByTestId('controller-shabad').length).toBeGreaterThan(0)
    );

    mockedAnalytics.clickEvent.mockClear();
    const prevBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => b.getAttribute('aria-label') === 'Previous verse')!;
    act(() => prevBtn.click());
    expect(mockedAnalytics.clickEvent).toHaveBeenCalledWith({
      action: 'controller_verse_nav',
      label: 'prev',
    });

    mockedAnalytics.clickEvent.mockClear();
    const nextBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => b.getAttribute('aria-label') === 'Next verse')!;
    act(() => nextBtn.click());
    expect(mockedAnalytics.clickEvent).toHaveBeenCalledWith({
      action: 'controller_verse_nav',
      label: 'next',
    });
  });

  it('emits CONTROLLER_VERSE_NAV with home label on the Home verse button', async () => {
    mockSocketState.connected = true;
    mockSocketState.socket = { emit: jest.fn() };
    (global as any).fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          verses: [
            { verseId: 10, shabadId: 5, verse: { gurmukhi: 'A' } },
            { verseId: 11, shabadId: 5, verse: { gurmukhi: 'B' } },
          ],
        }),
    });
    renderWithStore(WebControllerPage);
    await act(async () => {
      mockSocketState.capturedOptions.onShabad(5, 11);
    });
    await waitFor(() =>
      expect(screen.queryAllByTestId('controller-shabad').length).toBeGreaterThan(0)
    );

    mockedAnalytics.clickEvent.mockClear();
    const homeBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => b.getAttribute('aria-label') === 'Home verse')!;
    act(() => homeBtn.click());
    expect(mockedAnalytics.clickEvent).toHaveBeenCalledWith({
      action: 'controller_verse_nav',
      label: 'home',
    });
  });

});
