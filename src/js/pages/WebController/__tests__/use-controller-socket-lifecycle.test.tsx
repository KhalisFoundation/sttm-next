// How the controller's socket starts and ends: it waits for socket.io instead
// of hanging, gives up when the desktop never answers, and leaves the session
// when the page goes away.
import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { renderHook, act, waitFor } from '@testing-library/react';
import controllerReducer from '@/features/controller/controllerSlice';
import { DESKTOP_ANSWER_TIMEOUT_MS, useControllerSocket } from '../use-controller-socket';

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

jest.mock('../../../constants', () => ({
  TEXTS: { SYNC_DISCONNECT: 'Disconnect?' },
}));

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

const mount = () => {
  const store = configureStore({ reducer: { controller: controllerReducer } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );
  return renderHook(() => useControllerSocket({}), { wrapper });
};

const joinOk = () => {
  (global as unknown as { fetch: unknown }).fetch = jest.fn().mockResolvedValue({
    json: () => Promise.resolve({ data: { namespaceString: 'ABC-DEF' } }),
  });
};

describe('useControllerSocket: socket lifecycle', () => {
  beforeEach(() => {
    process.env.SYNC_API_URL = 'https://sync/';
    document.body.innerHTML = '';
    delete (window as unknown as { io?: unknown }).io;
    joinOk();
  });

  afterEach(() => {
    jest.useRealTimers();
    delete (window as unknown as { io?: unknown }).io;
  });

  it('connects once socket.io has loaded, instead of hanging when it was not there yet', async () => {
    const socket = fakeSocket();
    const { result } = mount();

    await act(async () => {
      result.current.connect('ABC-DEF', '1234');
    });
    // The join answered, but socket.io isn't on the page yet.
    expect(result.current.loading).toBe(true);

    const io = jest.fn().mockReturnValue(socket);
    (window as unknown as { io: unknown }).io = io;
    await act(async () => {
      document.querySelector('script')!.dispatchEvent(new Event('load'));
    });

    await waitFor(() =>
      expect(io).toHaveBeenCalledWith('https://sync/ABC-DEF', expect.objectContaining({ withCredentials: true })),
    );
    expect(socket.emit).toHaveBeenCalledWith('data', expect.objectContaining({ type: 'request-control', pin: '1234' }));
  });

  it('shows an error instead of a spinner when socket.io fails to load', async () => {
    const { result } = mount();
    await act(async () => {
      result.current.connect('ABC-DEF', '1234');
    });
    await act(async () => {
      document.querySelector('script')!.dispatchEvent(new Event('error'));
    });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeTruthy();
    expect(result.current.connected).toBe(false);
  });

  it('gives up with an error when the desktop never answers the PIN', async () => {
    jest.useFakeTimers();
    const socket = fakeSocket();
    (window as unknown as { io: unknown }).io = jest.fn().mockReturnValue(socket);
    const { result } = mount();

    await act(async () => {
      result.current.connect('ABC-DEF', '1234');
    });
    await waitFor(() => expect(socket.emit).toHaveBeenCalled());
    expect(result.current.loading).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(DESKTOP_ANSWER_TIMEOUT_MS);
    });
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeTruthy();
    expect(result.current.connected).toBe(false);
    expect(socket.disconnect).toHaveBeenCalled();
  });

  it('does not time out once the desktop has answered', async () => {
    jest.useFakeTimers();
    const socket = fakeSocket();
    (window as unknown as { io: unknown }).io = jest.fn().mockReturnValue(socket);
    const { result } = mount();

    await act(async () => {
      result.current.connect('ABC-DEF', '1234');
    });
    await waitFor(() => expect(socket.emit).toHaveBeenCalled());
    act(() => socket.fire('data', { type: 'response-control', success: true }));
    expect(result.current.connected).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(DESKTOP_ANSWER_TIMEOUT_MS);
    });
    expect(result.current.connected).toBe(true);
    expect(result.current.error).toBeFalsy();
    expect(socket.disconnect).not.toHaveBeenCalled();
  });

  it('reports nothing once the page has gone away while waiting for the desktop', async () => {
    jest.useFakeTimers();
    const { errorEvent } = jest.requireMock('../../../util/analytics');
    errorEvent.mockClear();
    const socket = fakeSocket();
    (window as unknown as { io: unknown }).io = jest.fn().mockReturnValue(socket);
    const { result, unmount } = mount();

    await act(async () => {
      result.current.connect('ABC-DEF', '1234');
    });
    await waitFor(() => expect(socket.emit).toHaveBeenCalled());
    // Leave before the desktop answers.
    unmount();
    jest.advanceTimersByTime(DESKTOP_ANSWER_TIMEOUT_MS);
    expect(errorEvent).not.toHaveBeenCalled();
  });

  it("doesn't let a replaced socket's timer report a failure", async () => {
    jest.useFakeTimers();
    const { errorEvent } = jest.requireMock('../../../util/analytics');
    errorEvent.mockClear();
    const first = fakeSocket();
    const second = fakeSocket();
    (window as unknown as { io: unknown }).io = jest.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
    const { result } = mount();

    await act(async () => {
      result.current.connect('ABC-DEF', '1234');
    });
    await waitFor(() => expect(first.emit).toHaveBeenCalled());
    // Connect again (e.g. a retry) before the desktop answered the first one.
    await act(async () => {
      result.current.connect('ABC-DEF', '1234');
    });
    await waitFor(() => expect(second.emit).toHaveBeenCalled());
    act(() => second.fire('data', { type: 'response-control', success: true }));

    await act(async () => {
      jest.advanceTimersByTime(DESKTOP_ANSWER_TIMEOUT_MS);
    });
    expect(errorEvent).not.toHaveBeenCalled();
    expect(result.current.connected).toBe(true);
  });

  it('leaves the session when the page goes away', async () => {
    const socket = fakeSocket();
    (window as unknown as { io: unknown }).io = jest.fn().mockReturnValue(socket);
    const { result, unmount } = mount();

    await act(async () => {
      result.current.connect('ABC-DEF', '1234');
    });
    await waitFor(() => expect(socket.emit).toHaveBeenCalled());
    act(() => socket.fire('data', { type: 'response-control', success: true }));

    unmount();
    expect(socket.disconnect).toHaveBeenCalled();
  });
});
