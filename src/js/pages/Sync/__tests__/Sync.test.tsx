// Joining and leaving a Sangat Sync session.
import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import syncReducer, { requestSyncDisconnect } from '@/features/sync/syncSlice';
import Sync from '../index';

jest.mock('@khalisfoundation/sikhi-ui', () => ({
  PrimaryButton: ({ children, onClick, type, disabled }: any) => (
    <button type={type ?? 'button'} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
  Box: ({ children }: any) => <div>{children}</div>,
  Icon: () => null,
  useIsMobile: () => false,
}));

// The viewer reads `data` as an object, as the real one does.
jest.mock('../Viewer', () => ({
  __esModule: true,
  default: ({ data }: { data: Record<string, unknown> }) => (
    <div data-testid="viewer">{Object.keys(data).join(',')}</div>
  ),
}));

jest.mock('@/components/BaaniPageLayout', () => ({
  __esModule: true,
  default: ({ children }: any) => <div>{children}</div>,
}));

jest.mock('@/components/SyncConnectLayout', () => ({
  SyncConnectLayout: ({ children }: any) => <div>{children}</div>,
}));

jest.mock('@/components/SyncCodeInput', () => ({
  SyncCodeInput: ({ value, onChange }: any) => (
    <input aria-label="Sync code" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

jest.mock('@/util/analytics', () => ({
  clickEvent: jest.fn(),
  errorEvent: jest.fn(),
  ACTIONS: {},
}));

jest.mock('@/util', () => ({
  saveToLocalStorage: jest.fn(),
  getStringFromLocalStorage: () => '',
}));

jest.mock('../../../constants', () => ({
  TEXTS: {
    SYNC_ERROR: 'Could not connect',
    SYNC_DISCONNECT: 'Disconnect?',
    SYNC_TITLE: 'Sangat Sync',
    SYNC_SUBTITLE: '',
    SYNC_DESCRIPTION: '',
  },
  LOCAL_STORAGE_KEY_FOR_SYNC_CODE: 'syncCode',
  SYNC_TYPES: { SHABAD: 'shabad', BANI: 'bani', CEREMONY: 'ceremony' },
}));

jest.mock('../../../features/actions', () => ({
  setFullScreenMode: (value: boolean) => ({ type: 'SET_FULLSCREEN_MODE', payload: value }),
}));

jest.mock('@/routes', () => ({ ROUTES: { SYNC: '/sync' } }));

type Handler = (d: unknown) => void;

const fakeSocket = () => {
  const handlers: Record<string, Handler[]> = {};
  return {
    emit: jest.fn(),
    on: jest.fn((event: string, cb: Handler) => {
      (handlers[event] = handlers[event] || []).push(cb);
    }),
    disconnect: jest.fn(),
    fire: (event: string, payload: unknown) => (handlers[event] || []).forEach((cb) => cb(payload)),
  };
};

const joined = (code: string) => ({ json: () => Promise.resolve({ data: { namespaceString: code } }) });
const refused = () => ({ json: () => Promise.resolve({ error: true, data: { error: 'No such host found.' } }) });

const renderSync = () => {
  const store = configureStore({
    reducer: { sync: syncReducer, fullScreenMode: (state: boolean = false) => state },
  });
  const view = render(
    <Provider store={store}>
      <Sync />
    </Provider>,
  );
  return { ...view, store };
};

const submitCode = (code: string) => {
  fireEvent.change(screen.getByLabelText('Sync code'), { target: { value: code } });
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
};

describe('Sangat Sync: joining and leaving', () => {
  let socket: ReturnType<typeof fakeSocket>;

  beforeEach(() => {
    process.env.SYNC_API_URL = 'https://sync/';
    document.body.innerHTML = '';
    socket = fakeSocket();
    (window as unknown as { io: unknown }).io = jest.fn().mockReturnValue(socket);
  });

  afterEach(() => {
    delete (window as unknown as { io?: unknown }).io;
  });

  it('starts the viewer empty after a wrong code and then the right one', async () => {
    // What the sync server answers for an unknown code.
    (global as any).fetch = jest.fn().mockResolvedValueOnce(refused()).mockResolvedValueOnce(joined('ABC-DEF'));
    renderSync();

    await act(async () => submitCode('XYZXYZ'));
    expect(await screen.findByText('Could not connect')).toBeInTheDocument();

    await act(async () => submitCode('ABCDEF'));
    // Nothing from the failed attempt is left for the viewer to show.
    expect(await screen.findByTestId('viewer')).toHaveTextContent(/^$/);
  });

  it('shows the viewer instead of crashing when a failed join had no data at all', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValueOnce({ json: () => Promise.resolve({ error: true }) })
      .mockResolvedValueOnce(joined('ABC-DEF'));
    renderSync();

    await act(async () => submitCode('XYZXYZ'));
    await act(async () => submitCode('ABCDEF'));
    expect(await screen.findByTestId('viewer')).toBeInTheDocument();
  });

  it('leaves the session when Stop is pressed', async () => {
    (global as any).fetch = jest.fn().mockResolvedValue(joined('ABC-DEF'));
    const { store } = renderSync();
    await act(async () => submitCode('ABCDEF'));
    await screen.findByTestId('viewer');

    act(() => {
      store.dispatch(requestSyncDisconnect());
    });
    expect(socket.disconnect).toHaveBeenCalled();
    expect(screen.queryByTestId('viewer')).not.toBeInTheDocument();
  });

  it('leaves the session when the page goes away', async () => {
    (global as any).fetch = jest.fn().mockResolvedValue(joined('ABC-DEF'));
    const { unmount } = renderSync();
    await act(async () => submitCode('ABCDEF'));
    await screen.findByTestId('viewer');

    unmount();
    expect(socket.disconnect).toHaveBeenCalled();
  });

  it('opens only one socket when it reconnects', async () => {
    (global as any).fetch = jest.fn().mockResolvedValue(joined('ABC-DEF'));
    const { store } = renderSync();
    await act(async () => submitCode('ABCDEF'));
    await screen.findByTestId('viewer');
    act(() => {
      store.dispatch(requestSyncDisconnect());
    });

    const second = fakeSocket();
    (window as unknown as { io: jest.Mock }).io.mockReturnValue(second);
    await act(async () => submitCode('ABCDEF'));
    await screen.findByTestId('viewer');
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
    expect(second.disconnect).not.toHaveBeenCalled();
  });

  it('waits for socket.io before showing the session as connected', async () => {
    delete (window as unknown as { io?: unknown }).io;
    (global as any).fetch = jest.fn().mockResolvedValue(joined('ABC-DEF'));
    renderSync();

    await act(async () => submitCode('ABCDEF'));
    await waitFor(() => expect((global as any).fetch).toHaveBeenCalled());
    // Joined, but there is no socket yet, so not "connected".
    expect(screen.queryByTestId('viewer')).not.toBeInTheDocument();

    const io = jest.fn().mockReturnValue(socket);
    (window as unknown as { io: unknown }).io = io;
    await act(async () => {
      document.querySelector('script')!.dispatchEvent(new Event('load'));
    });
    expect(await screen.findByTestId('viewer')).toBeInTheDocument();
    expect(io).toHaveBeenCalledWith('https://sync/ABC-DEF', expect.objectContaining({ withCredentials: true }));
  });
});
