import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from 'react-query';
import configureStore from 'redux-mock-store';

// ── Mocks ──────────────────────────────────────────────────────────────

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

const mockUseGetUser = jest.fn();

jest.mock('@/hooks', () => ({
  useGetUser: () => mockUseGetUser(),
}));

// Profile (avatar + name) comes from the user-store; stub it so no real fetch
// runs. Empty profile keeps the avatar as the icon fallback.
jest.mock('@/util/profile-api', () => ({
  fetchProfile: jest.fn().mockResolvedValue({
    id: '1',
    email: 'test@example.com',
    name: null,
    avatar: null,
    avatarUpdatedAt: null,
  }),
  updateProfile: jest.fn(),
  uploadAvatar: jest.fn(),
  deleteAvatar: jest.fn(),
}));

// Notifications feed + read state also come from the user-store; stub with a
// single unread item so the count shows once the query resolves.
jest.mock('@/util/notifications-api', () => ({
  fetchNotifications: jest.fn().mockResolvedValue({
    notifications: [
      {
        id: 'welcome-2026',
        scope: 'global',
        type: 'announcement',
        title: 'Welcome',
        body: 'Hello',
        timestamp: 1783036800000,
        read: false,
      },
    ],
    unreadCount: 1,
  }),
  markNotificationsRead: jest.fn().mockResolvedValue({ notifications: [], unreadCount: 0 }),
}));

// The year-end appeal is off unless a test turns it on, so the tests below do
// not depend on today's date.
jest.mock('@/util/donation-appeal', () => ({
  DONATE_URL: 'https://dvn.org/onlinesangat',
  isDonationAppealOn: jest.fn(() => false),
}));

jest.mock('next/link', () => {
  const MockLink = ({ children, href, ...rest }: any) => (
    <a href={href} {...rest}>{children}</a>
  );
  MockLink.displayName = 'MockLink';
  return MockLink;
});

jest.mock('@khalisfoundation/sikhi-ui', () => {
  const Icon = ({ name, size, ...rest }: any) => (
    <span data-testid={`icon-${name}`} data-size={size} {...rest} />
  );
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const SideLabeledButton = ({ label, icon, direction: _d, variant: _v, ...rest }: any) => (
    <button {...rest}>{icon}{label}</button>
  );
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const PrimaryButton = ({ children, variant: _v, shape: _s, mode: _m, imageSrc: _is, imageAlt: _ia, ...rest }: any) => (
    <button {...rest}>{children}</button>
  );
  const DoodleLogo = ({ className, ...rest }: any) => (
    <div data-testid="doodle-logo" className={className} {...rest} />
  );
  const SttmMark = ({ theme, ...rest }: any) => (
    <div data-testid="sttm-mark" data-theme={theme} {...rest} />
  );
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const Adorner = ({ children, topRight, className, placement: _p, ...rest }: any) => (
    <div data-testid="adorner" className={className} {...rest}>
      {children}
      {topRight && <div data-testid="adorner-top-right">{topRight}</div>}
    </div>
  );
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const Badge = ({ children, variant: _v, size: _s, ...rest }: any) => <span {...rest}>{children}</span>;
  const useTheme = () => ({
    themeKey: 'system',
    resolvedThemeKey: 'khalis-blue-light',
    setTheme: jest.fn(),
    theme: {},
    themes: [],
    themeOptions: [],
    cssVariables: {},
  });
  const PopupMenu = ({ children }: any) => (
    <div data-testid="popup-menu">{children}</div>
  );
  const useIsMobile = () => false;
  const useLocalStorage = (_key: string, initial: unknown) => [initial, jest.fn(), jest.fn()];
  const Dialog = ({ isOpen, children }: any) => (isOpen ? <div>{children}</div> : null);
  const cn = (...args: unknown[]) => args.filter(Boolean).join(' ');
  const Tooltip = ({ children }: any) => <div data-testid="tooltip">{children}</div>;
  return {
    Icon,
    SideLabeledButton,
    PrimaryButton,
    DoodleLogo,
    SttmMark,
    Adorner,
    Badge,
    useTheme,
    PopupMenu,
    useIsMobile,
    useLocalStorage,
    Dialog,
    cn,
    Tooltip,
  };
});

jest.mock('@/features/actions', () => ({
  setSidebarOpen: jest.fn((open: boolean) => ({ type: 'ui/setSidebarOpen', payload: open })),
  setSearchPanelOpen: jest.fn((open: boolean) => ({ type: 'ui/setSearchPanelOpen', payload: open })),
}));

jest.mock('../Search/TabbedSearch', () => {
  const MockTabbedSearch = () => <div data-testid="tabbed-search" />;
  MockTabbedSearch.displayName = 'MockTabbedSearch';
  return MockTabbedSearch;
});

// ── Helpers ────────────────────────────────────────────────────────────

import { Header } from '../Header';
import { isDonationAppealOn } from '@/util/donation-appeal';

const mockStore = configureStore([]);

const renderHeader = (
  props: any = {},
  userState: any = undefined,
  { withToken = true }: { withToken?: boolean } = {},
) => {
  mockUseGetUser.mockReturnValue({ user: userState, isLoading: false });
  // The notifications query only runs with a session token present.
  if (withToken) {
    window.localStorage.setItem('__khalis_auth_token__', 'test-token');
  } else {
    window.localStorage.removeItem('__khalis_auth_token__');
  }
  const store = mockStore({ isSidebarOpen: false, isSearchPanelOpen: false });
  store.dispatch = jest.fn(store.dispatch);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <Provider store={store}>
        <Header {...props} />
      </Provider>
    </QueryClientProvider>
  );
  return { ...result, store };
};

const loggedInUser = {
  email: 'test@example.com',
  iat: 1700000000,
  firstname: 'Harpreet',
  lastname: 'Singh',
  nameID: 'test@example.com',
  nameIDFormat: 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
};

// ── Tests ──────────────────────────────────────────────────────────────

describe('Header — unit tests', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('logged out: Sign In visible, notifications/avatar hidden', () => {
    renderHeader({}, undefined);

    expect(screen.getByText('Sign In')).toBeInTheDocument();
    expect(screen.queryByLabelText('Notifications')).not.toBeInTheDocument();
    expect(screen.queryByTestId('icon-bell')).not.toBeInTheDocument();
    expect(screen.queryByTestId('icon-user')).not.toBeInTheDocument();
  });

  it('logged in: notifications/avatar visible, Sign In hidden', async () => {
    renderHeader({}, loggedInUser);

    expect(screen.queryByText('Sign In')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Notifications')).toBeInTheDocument();
    expect(screen.getByTestId('icon-bell')).toBeInTheDocument();
    expect(screen.getByLabelText('Harpreet Singh')).toBeInTheDocument();
    // Flush the async notifications/profile queries so no act() warning trails.
    await screen.findByTestId('notification-count');
  });

  it('unread count on the bell when logged in', async () => {
    renderHeader({}, loggedInUser);

    // Driven by the server unread count once the notifications query resolves.
    expect(await screen.findByTestId('notification-count')).toHaveTextContent(/^1$/);
  });
});

describe('Header — year-end appeal in the notifications', () => {
  const mockAppealOn = isDonationAppealOn as jest.Mock;

  beforeEach(() => {
    mockAppealOn.mockReturnValue(true);
  });

  afterEach(() => {
    mockAppealOn.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it('logged out: the bell shows beside Sign In, with a count of 1', () => {
    renderHeader({}, undefined, { withToken: false });

    expect(screen.getByText('Sign In')).toBeInTheDocument();
    expect(screen.getByLabelText('Notifications')).toBeInTheDocument();
    expect(screen.getByTestId('notification-count')).toHaveTextContent(/^1$/);
  });
});

// ── Snapshot Tests ─────────────────────────────────────────────────────

describe('Header — snapshots', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('snapshot: logged out nav layout', () => {
    const { container } = renderHeader({}, undefined);
    expect(container).toMatchSnapshot();
  });

  it('snapshot: logged in with unread badge + online indicator', async () => {
    const { container } = renderHeader({}, loggedInUser);
    // Wait for the async notifications query so the unread count is present.
    await screen.findByTestId('notification-count');
    expect(container).toMatchSnapshot();
  });
});
