import { injectSocketIoScript, loadSocketIo, socketIoScriptSrc } from '../socket-io';

describe('loadSocketIo', () => {
  beforeEach(() => {
    process.env.SYNC_API_URL = 'https://sync.example/';
    document.body.innerHTML = '';
    delete (window as unknown as { io?: unknown }).io;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const script = () =>
    document.querySelector<HTMLScriptElement>(`script[src="${socketIoScriptSrc()}"]`);

  it('resolves at once when socket.io is already loaded', async () => {
    const io = jest.fn();
    (window as unknown as { io: unknown }).io = io;
    await expect(loadSocketIo()).resolves.toBe(io);
  });

  it('adds the script once', () => {
    injectSocketIoScript();
    injectSocketIoScript();
    expect(document.querySelectorAll('script')).toHaveLength(1);
    expect(script()?.src).toBe('https://sync.example/socket.io/socket.io.js');
  });

  it('waits for the script to load, then resolves with socket.io', async () => {
    const loading = loadSocketIo();
    const io = jest.fn();
    (window as unknown as { io: unknown }).io = io;
    script()!.dispatchEvent(new Event('load'));
    await expect(loading).resolves.toBe(io);
  });

  it('rejects when the script fails to load', async () => {
    const loading = loadSocketIo();
    script()!.dispatchEvent(new Event('error'));
    await expect(loading).rejects.toThrow('failed to load');
  });

  it('tries again after a failed load, instead of failing at once until a reload', async () => {
    const first = loadSocketIo();
    script()!.dispatchEvent(new Event('error'));
    await expect(first).rejects.toThrow('failed to load');
    // The failed script is gone, so the next call adds a fresh one...
    expect(script()).toBeNull();

    const second = loadSocketIo();
    expect(document.querySelectorAll('script')).toHaveLength(1);
    // ...which can still load.
    const io = jest.fn();
    (window as unknown as { io: unknown }).io = io;
    script()!.dispatchEvent(new Event('load'));
    await expect(second).resolves.toBe(io);
  });

  it('rejects when socket.io never arrives', async () => {
    jest.useFakeTimers();
    const loading = loadSocketIo(1000);
    jest.advanceTimersByTime(1000);
    await expect(loading).rejects.toThrow('did not load in time');
  });
});
