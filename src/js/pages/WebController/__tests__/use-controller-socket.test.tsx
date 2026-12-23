import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { renderHook, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import controllerReducer, {
  setControllerPaused,
  requestControllerDisconnect,
} from '@/features/controller/controllerSlice';
import { useControllerSocket } from '../use-controller-socket';
import { DesktopPageContext } from '@/util/desktop-page';

const mockConnectDirect = jest.fn();
jest.mock('@/util/local-network/browser-channel', () => ({
  connectDirect: (...args: unknown[]) => mockConnectDirect(...args),
}));

jest.mock('@/routes', () => ({ ROUTES: { CONTROLLER: '/controller' } }));

jest.mock('../../../util/analytics', () => ({
  pageView: jest.fn(),
  clickEvent: jest.fn(),
  errorEvent: jest.fn(),
  ACTIONS: {
    CONTROLLER_CONNECT_FAILED: 'CONTROLLER_CONNECT_FAILED',
    CONTROLLER_CONNECTED: 'CONTROLLER_CONNECTED',
  },
}));

const mockShowToast = jest.fn();
jest.mock('@/util', () => ({ showToast: (...args: unknown[]) => mockShowToast(...args) }));

jest.mock('../../../constants', () => ({
  TEXTS: { SYNC_DISCONNECT: 'Disconnect?' },
}));

interface FakeSocket {
  connected?: boolean;
  emit: jest.Mock;
  on: jest.Mock;
  disconnect: jest.Mock;
  close: jest.Mock;
  fire: (event: string, payload: any) => void;
}

const buildFakeSocket = (): FakeSocket => {
  const handlers: Record<string, ((d: any) => void)[]> = {};
  return {
    emit: jest.fn(),
    on: jest.fn((evt: string, cb: (d: any) => void) => {
      (handlers[evt] = handlers[evt] || []).push(cb);
    }),
    disconnect: jest.fn(),
    close: jest.fn(),
    fire: (evt, payload) => (handlers[evt] || []).forEach((cb) => cb(payload)),
  };
};

const mountHook = (
  options: Parameters<typeof useControllerSocket>[0] = {},
  preloaded?: Partial<{ isPaused: boolean; disconnectRequested: boolean; servedByDesktop: boolean }>
) => {
  const store = configureStore({ reducer: { controller: controllerReducer } });
  if (preloaded?.isPaused) store.dispatch(setControllerPaused(true));
  if (preloaded?.disconnectRequested) store.dispatch(requestControllerDisconnect());

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <DesktopPageContext.Provider value={Boolean(preloaded?.servedByDesktop)}>
      <Provider store={store}>{children}</Provider>
    </DesktopPageContext.Provider>
  );
  const out = renderHook(() => useControllerSocket(options), { wrapper });
  return { ...out, store };
};

describe('useControllerSocket', () => {
  let fakeSocket: FakeSocket;

  beforeEach(() => {
    process.env.SYNC_API_URL = 'https://sync/';
    fakeSocket = buildFakeSocket();
    (window as any).io = jest.fn().mockReturnValue(fakeSocket);
  });

  afterEach(() => {
    delete (window as any).io;
    jest.restoreAllMocks();
  });

  it('starts with no socket and not connected', () => {
    const { result } = mountHook();
    expect(result.current.socket).toBeNull();
    expect(result.current.connected).toBe(false);
    expect(result.current.controllerPin).toBe(0);
  });

  it('flags codeError when the join API returns an error', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ error: 'bad code' }) });

    const { result } = mountHook();
    await act(async () => {
      result.current.connect('XYZ-123', '0000');
    });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.codeError).toBe(true);
    expect(result.current.connected).toBe(false);
    expect(result.current.socket).toBeNull();
  });

  it('connects on successful response-control with success: true', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({
        json: () =>
          Promise.resolve({ data: { namespaceString: 'abc-123' } }),
      });

    const { result } = mountHook();
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());

    act(() => {
      fakeSocket.fire('data', {
        type: 'response-control',
        success: true,
        settings: { darkMode: true },
      });
    });

    expect(result.current.connected).toBe(true);
    expect(result.current.namespaceString).toBe('abc-123');
    expect(result.current.controllerPin).toBe(4321);
    expect(result.current.desktopSettings).toEqual({ darkMode: true });
    expect(result.current.socket).not.toBeNull();
    expect(result.current.codeError).toBe(false);
    expect(result.current.pinError).toBe(false);
  });

  it('flags pinError when response-control success is false', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });

    const { result } = mountHook();
    await act(async () => {
      result.current.connect('ABC-123', '0000');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: false });
    });
    expect(result.current.pinError).toBe(true);
    expect(result.current.connected).toBe(false);
    expect(fakeSocket.disconnect).toHaveBeenCalled();
  });

  it("stays connected when the desktop refuses someone else's PIN", async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });

    const { result } = mountHook();
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true, settings: {} });
    });
    // The whole session hears the answer to another controller's wrong PIN.
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: false });
    });

    expect(result.current.connected).toBe(true);
    expect(result.current.pinError).toBe(false);
    expect(fakeSocket.disconnect).not.toHaveBeenCalled();
  });

  it("is not let in by the answer to someone else's PIN after being refused", async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });

    const { result } = mountHook();
    await act(async () => {
      result.current.connect('ABC-123', '0000');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: false });
    });
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true, settings: {} });
    });

    expect(result.current.connected).toBe(false);
    expect(result.current.pinError).toBe(true);
  });

  it('emits the request-control handshake on connect', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({
        json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }),
      });
    const { result } = mountHook();
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect(fakeSocket.emit).toHaveBeenCalled());
    expect(fakeSocket.emit).toHaveBeenCalledWith('data', {
      host: 'sttm-web',
      type: 'request-control',
      pin: '4321',
    });
  });

  it('routes incoming shabad/bani/ceremony/settings to the supplied handlers', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({
        json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }),
      });
    const onShabad = jest.fn();
    const onCeremony = jest.fn();
    const onBani = jest.fn();
    const onSettings = jest.fn();

    const { result } = mountHook({ onShabad, onCeremony, onBani, onSettings });
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true, settings: {} });
    });

    act(() => {
      fakeSocket.fire('data', { type: 'shabad', id: 5, highlight: 100, homeId: 99, host: 'sttm-desktop' });
      fakeSocket.fire('data', { type: 'ceremony', id: 3, highlight: 200, lineCount: 4, host: 'sttm-desktop' });
      fakeSocket.fire('data', { type: 'bani', id: 7, highlight: 300, baniLength: 'long', mangalPosition: 'above', lineCount: 2, host: 'sttm-desktop' });
      fakeSocket.fire('data', { type: 'settings', settings: { foo: 'bar' }, host: 'sttm-desktop' });
    });

    expect(onShabad).toHaveBeenCalledWith(5, 100, 99);
    expect(onCeremony).toHaveBeenCalledWith(3, 200, 4);
    expect(onBani).toHaveBeenCalledWith(7, 300, 'long', 'above', 2);
    expect(onSettings).toHaveBeenCalledWith({ foo: 'bar' });
    expect(result.current.desktopSettings).toEqual({ foo: 'bar' });
  });

  it('routes incoming history events with action through onHistory', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({
        json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }),
      });
    const onHistory = jest.fn();
    const { result } = mountHook({ onHistory });
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true });
    });

    act(() => {
      fakeSocket.fire('data', {
        type: 'history',
        host: 'sttm-desktop',
        action: 'sync',
        entries: [{ shabadId: 1, label: 'X', kind: 'shabad' }],
      });
      fakeSocket.fire('data', {
        type: 'history',
        host: 'sttm-desktop',
        action: 'add',
        entry: { shabadId: 2, label: 'Y', kind: 'bani' },
      });
      fakeSocket.fire('data', {
        type: 'history',
        host: 'sttm-desktop',
        action: 'remove',
        entry: { shabadId: 2, kind: 'bani' },
      });
      fakeSocket.fire('data', { type: 'history', host: 'sttm-desktop', action: 'clear' });
    });

    expect(onHistory).toHaveBeenCalledTimes(4);
    expect(onHistory.mock.calls[0][0].action).toBe('sync');
    expect(onHistory.mock.calls[0][0].entries).toEqual([
      { shabadId: 1, label: 'X', kind: 'shabad' },
    ]);
    expect(onHistory.mock.calls[1][0].action).toBe('add');
    expect(onHistory.mock.calls[2][0].action).toBe('remove');
    expect(onHistory.mock.calls[3][0].action).toBe('clear');
  });

  it('does not call onHistory when action is missing from the payload', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({
        json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }),
      });
    const onHistory = jest.fn();
    const { result } = mountHook({ onHistory });
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true });
    });
    act(() => {
      fakeSocket.fire('data', { type: 'history', host: 'sttm-desktop' });
    });
    expect(onHistory).not.toHaveBeenCalled();
  });

  it('ignores echo events from sttm-web and verseChange-only payloads', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
    const onShabad = jest.fn();
    const { result } = mountHook({ onShabad });
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true });
    });
    act(() => {
      fakeSocket.fire('data', { type: 'shabad', id: 5, host: 'sttm-web' });
      fakeSocket.fire('data', { verseChange: true, highlight: 5, host: 'sttm-desktop' });
    });
    expect(onShabad).not.toHaveBeenCalled();
  });

  it('blocks emits through the wrapped socket while paused', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
    const { result, store } = mountHook();
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true });
    });

    fakeSocket.emit.mockClear();

    // un-paused emit goes through
    result.current.socket?.emit('data', { ping: 1 });
    expect(fakeSocket.emit).toHaveBeenCalledWith('data', { ping: 1 });

    // pause and confirm emits are dropped
    act(() => {
      store.dispatch(setControllerPaused(true));
    });
    fakeSocket.emit.mockClear();
    result.current.socket?.emit('data', { ping: 2 });
    expect(fakeSocket.emit).not.toHaveBeenCalled();
  });

  it('drops taps made while the socket is disconnected instead of sending them on reconnect', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
    const { result } = mountHook();
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true });
    });
    fakeSocket.emit.mockClear();
    mockShowToast.mockClear();

    // The network drops: Socket.IO would queue these and send them all later.
    fakeSocket.connected = false;
    result.current.socket?.emit('data', { type: 'shabad', id: 1 });
    result.current.socket?.emit('data', { type: 'shabad', id: 2 });
    expect(fakeSocket.emit).not.toHaveBeenCalled();
    // One message for a burst of taps, not one per tap.
    expect(mockShowToast).toHaveBeenCalledTimes(1);

    // Back online: taps go through again.
    fakeSocket.connected = true;
    result.current.socket?.emit('data', { type: 'shabad', id: 3 });
    expect(fakeSocket.emit).toHaveBeenCalledWith('data', { type: 'shabad', id: 3 });
  });

  it('disconnects when redux disconnectRequested is dispatched', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
    const onDisconnect = jest.fn();
    const { result, store } = mountHook({ onDisconnect });
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true });
    });
    expect(result.current.connected).toBe(true);

    act(() => {
      store.dispatch(requestControllerDisconnect());
    });

    expect(fakeSocket.disconnect).toHaveBeenCalled();
    expect(result.current.connected).toBe(false);
    expect(result.current.socket).toBeNull();
    expect(onDisconnect).toHaveBeenCalledTimes(1);
  });

  // The join used to fail at the first network error; it now keeps trying for
  // about two minutes (a restart, or a busy server), then fails the same way.
  it('flags error and stops loading once the join fetch keeps rejecting', async () => {
    jest.useFakeTimers();
    try {
      (global as any).fetch = jest.fn().mockRejectedValue(new Error('network'));
      const { result } = mountHook();
      await act(async () => {
        result.current.connect('ABC-123', '4321');
      });
      await waitFor(() => expect(result.current.retrying).toBe(true));
      expect(result.current.loading).toBe(true);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(3 * 60_000);
      });
      expect(result.current.loading).toBe(false);
      expect(result.current.retrying).toBe(false);
      expect(result.current.connected).toBe(false);
      expect(result.current.error).toBeInstanceOf(Error);
      expect((global as any).fetch.mock.calls.length).toBeGreaterThan(5);
    } finally {
      jest.useRealTimers();
    }
  });

  it('tries again while the server is busy, then connects', async () => {
    jest.useFakeTimers();
    try {
      (global as any).fetch = jest
        .fn()
        .mockResolvedValueOnce({ status: 429, json: () => Promise.reject(new Error('not json')) })
        .mockResolvedValueOnce({ status: 502, json: () => Promise.reject(new Error('not json')) })
        .mockResolvedValue({ status: 200, json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
      const { result } = mountHook();
      await act(async () => {
        result.current.connect('ABC-123', '4321');
      });
      await waitFor(() => expect(result.current.retrying).toBe(true));
      await act(async () => {
        await jest.advanceTimersByTimeAsync(10_000);
      });
      expect((window as any).io).toHaveBeenCalledWith('https://sync/abc-123', expect.objectContaining({ transports: ['websocket', 'polling'] }));
      expect(result.current.retrying).toBe(false);
      act(() => {
        fakeSocket.fire('data', { type: 'response-control', success: true });
      });
      expect(result.current.connected).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  it('leaves the session when the server refuses the socket because it has ended', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
    const onDisconnect = jest.fn();
    const { result } = mountHook({ onDisconnect });
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true });
    });
    expect(result.current.connected).toBe(true);

    // A dropped connection is retried by Socket.IO; only "ended" ends it.
    act(() => {
      fakeSocket.fire('connect_error', new Error('websocket error'));
    });
    expect(result.current.connected).toBe(true);
    act(() => {
      fakeSocket.fire('connect_error', new Error('Invalid namespace'));
    });
    expect(result.current.connected).toBe(false);
    expect(fakeSocket.disconnect).toHaveBeenCalled();
    expect(onDisconnect).toHaveBeenCalledTimes(1);
  });

  it('closes the socket when the page is left', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
    const { result, unmount } = mountHook();
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    expect(fakeSocket.disconnect).not.toHaveBeenCalled();
    unmount();
    expect(fakeSocket.disconnect).toHaveBeenCalled();
  });

  it('forwards .on() through the wrapped socket', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
    const { result } = mountHook();
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true });
    });

    fakeSocket.on.mockClear();
    const cb = jest.fn();
    result.current.socket?.on('custom-event', cb);
    expect(fakeSocket.on).toHaveBeenCalledWith('custom-event', cb);
  });

  it('attaches a beforeunload prompt while connected', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
    const { result } = mountHook();
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true });
    });

    const evt = new Event('beforeunload') as BeforeUnloadEvent;
    Object.defineProperty(evt, 'returnValue', { writable: true, value: '' });
    window.dispatchEvent(evt);
    expect(evt.returnValue).toBe('Disconnect?');
  });

  it('beforeunload is a no-op when not connected', () => {
    mountHook();
    const evt = new Event('beforeunload') as BeforeUnloadEvent;
    Object.defineProperty(evt, 'returnValue', { writable: true, value: '' });
    window.dispatchEvent(evt);
    expect(evt.returnValue).toBe('');
  });

  it('returns early when window.io is not loaded', async () => {
    delete (window as any).io;
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
    const { result } = mountHook();
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    // No socket created, no error thrown
    expect(result.current.socket).toBeNull();
    expect(result.current.connected).toBe(false);
  });

  it('clears state when the socket emits a "close" event', async () => {
    (global as any).fetch = jest
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
    const onDisconnect = jest.fn();
    const { result } = mountHook({ onDisconnect });
    await act(async () => {
      result.current.connect('ABC-123', '4321');
    });
    await waitFor(() => expect((window as any).io).toHaveBeenCalled());
    act(() => {
      fakeSocket.fire('data', { type: 'response-control', success: true });
    });
    expect(result.current.connected).toBe(true);

    act(() => {
      fakeSocket.fire('close', undefined);
    });
    expect(result.current.connected).toBe(false);
    expect(result.current.namespaceString).toBe('');
    expect(result.current.socket).toBeNull();
    expect(onDisconnect).toHaveBeenCalledTimes(1);
  });
  describe("with a desktop's address after # in the link", () => {
    const FINGERPRINT = 'AB'.repeat(32);

    beforeEach(() => {
      window.location.hash = `#lan=192.168.1.20:4000&fp=${FINGERPRINT}`;
      mockConnectDirect.mockReset();
      mockConnectDirect.mockResolvedValue({ send: jest.fn(), on: jest.fn(), close: jest.fn() });
    });
    afterEach(() => {
      window.location.hash = '';
    });

    it('on the page the desktop serves, connects straight to that desktop without the sync server', async () => {
      (global as any).fetch = jest.fn();
      const { result } = mountHook({}, { servedByDesktop: true });
      await act(async () => {
        result.current.connect('LOCAL', '1234');
      });
      await waitFor(() =>
        expect(mockConnectDirect).toHaveBeenCalledWith({
          host: '192.168.1.20',
          port: 4000,
          fingerprint: FINGERPRINT,
        })
      );
      expect((global as any).fetch).not.toHaveBeenCalled();
      expect((window as any).io).not.toHaveBeenCalled();
    });

    it('on the website, never connects to it: the code goes to the sync server like any other', async () => {
      (global as any).fetch = jest
        .fn()
        .mockResolvedValue({ json: () => Promise.resolve({ error: 'bad code' }) });
      const { result } = mountHook();
      await act(async () => {
        result.current.connect('LOCAL', '1234');
      });
      await waitFor(() => expect(result.current.loading).toBe(false));
      expect(mockConnectDirect).not.toHaveBeenCalled();
      expect((global as any).fetch).toHaveBeenCalled();
      expect(result.current.codeError).toBe(true);
      expect(result.current.connected).toBe(false);
    });
  });

  it('opens no socket when the page is left while the join request is in flight', async () => {
    let answerJoin: (value: unknown) => void = () => {};
    (global as any).fetch = jest.fn().mockReturnValue(new Promise((resolve) => { answerJoin = resolve; }));
    const { result, unmount } = mountHook();
    act(() => {
      result.current.connect('ABC-123', '4321');
    });
    unmount();
    await act(async () => {
      answerJoin({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
    });
    expect((window as any).io).not.toHaveBeenCalled();
    expect(fakeSocket.emit).not.toHaveBeenCalled();
  });

  it('opens no socket when the page is left while socket.io is still loading', async () => {
    jest.useFakeTimers();
    try {
      const io = (window as any).io;
      delete (window as any).io;
      (global as any).fetch = jest
        .fn()
        .mockResolvedValue({ json: () => Promise.resolve({ data: { namespaceString: 'abc-123' } }) });
      const { result, unmount } = mountHook();
      await act(async () => {
        result.current.connect('ABC-123', '4321');
      });
      unmount();
      // socket.io finishes loading after the page is gone.
      (window as any).io = io;
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      expect(io).not.toHaveBeenCalled();
      expect(fakeSocket.emit).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});
