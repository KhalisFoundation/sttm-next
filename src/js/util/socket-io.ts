// The socket.io client for Sangat Sync and the Bani Controller. It comes from
// the sync server itself (/socket.io/socket.io.js), so it loads at runtime and
// may not be there yet when someone presses Connect.

export interface SyncSocket {
  emit: (event: string, payload: unknown) => void;
  on: (event: string, cb: (data: never) => void) => void;
  disconnect?: () => void;
}

export type SocketIoFactory = (url: string, opts?: object) => SyncSocket;

const LOAD_TIMEOUT_MS = 15000;

export const socketIoScriptSrc = () => `${process.env.SYNC_API_URL}socket.io/socket.io.js`;

const loadedIo = (): SocketIoFactory | undefined => {
  const io = (window as unknown as { io?: unknown }).io;
  return typeof io === 'function' ? (io as SocketIoFactory) : undefined;
};

/** Adds the socket.io script to the page, once. */
export function injectSocketIoScript(): HTMLScriptElement {
  const src = socketIoScriptSrc();
  let script = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
  if (script === null) {
    script = document.createElement('script');
    script.src = src;
    document.body.appendChild(script);
  }
  return script;
}

/**
 * The socket.io client, once its script has loaded. Rejects if the script
 * fails to load, or isn't there after `timeoutMs`, so a caller can show an
 * error instead of waiting forever.
 */
export function loadSocketIo(timeoutMs = LOAD_TIMEOUT_MS): Promise<SocketIoFactory> {
  const ready = loadedIo();
  if (ready) return Promise.resolve(ready);

  const script = injectSocketIoScript();
  return new Promise((resolve, reject) => {
    // A script that loaded before we started listening fires no more events,
    // so also check now and then.
    const poll = setInterval(() => {
      const io = loadedIo();
      if (io) finish(io);
    }, 250);
    const timer = setTimeout(() => finish(new Error('The sync client did not load in time')), timeoutMs);
    const onLoad = () => finish(loadedIo() ?? new Error('The sync client loaded without socket.io'));
    const onError = () => finish(new Error('The sync client failed to load'));

    function finish(result: SocketIoFactory | Error) {
      clearInterval(poll);
      clearTimeout(timer);
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
      if (result instanceof Error) {
        // A failed <script> fires no more events, so leaving it in the page
        // would make every later call wait the whole timeout and fail again.
        // Remove it, so the next call adds a fresh one and really retries.
        // (A script that failed before we started listening shows up only as
        // the timeout, so that case removes it too.)
        script.remove();
        reject(result);
      } else {
        resolve(result);
      }
    }

    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);
  });
}
