// Local network ("direct") sync: a phone talks straight to the desktop, with
// no sync server. The desktop's QR code / link carries its address and
// certificate fingerprint after `#`:
//   /control#lan=192.168.1.20:4000&fp=…   (Bani Controller)
//   /sync#lan=192.168.1.20:4000&fp=…      (Sangat Sync)
// or the desktop's short name, typed or in a link: /sync#local=k7p2
//
// The controller and Sangat Sync pages are written against a Socket.IO-like
// socket; `directSocket` gives them one over a direct connection, so the same
// page logic runs either way.

import { connectDirect, parseDirectLink, type DirectAddress, type SyncChannel } from '@/util/local-network';
export { normalizeDesktopName } from '@/util/local-network';

/** Stands in for the session code on a direct session. */
export const LOCAL_SESSION = 'LOCAL';

/** The desktop's address from the page's URL, or null on a normal (online) visit. */
export const directAddressFromUrl = (): DirectAddress | null =>
  typeof window === 'undefined' ? null : parseDirectLink(window.location.hash);

/**
 * Puts a typed local name in the URL (`#local=k7p2`), where the connect code
 * reads it, and so the page reconnects to it on refresh.
 */
export const setLocalNameInUrl = (name: string): void => {
  window.history.replaceState(window.history.state, '', `${window.location.pathname}#local=${name}`);
};

type Listener = (data: never) => void;

export interface DirectSocket {
  emit: (event: string, payload: unknown) => void;
  on: (event: string, cb: Listener) => void;
  disconnect: () => void;
  close: () => void;
}

/** A Socket.IO-like socket over a direct session. */
export function directSocket(channel: SyncChannel): DirectSocket {
  return {
    emit: (event, payload) => {
      if (event === 'data' && payload && typeof payload === 'object') channel.send(payload);
    },
    on: (event, cb) => {
      if (event === 'data') channel.on('message', (message) => cb(message as never));
      // The desktop ended the session, or it couldn't be reached for too long.
      else if (event === 'close') {
        channel.on('status', (status, reason) => {
          if (status === 'ended' && reason !== 'closed') cb(undefined as never);
        });
      }
    },
    disconnect: () => channel.close(),
    close: () => channel.close(),
  };
}

/** Connects to the desktop in the URL. Rejects when it can't be reached. */
export async function connectDirectFromUrl(): Promise<DirectSocket> {
  const address = directAddressFromUrl();
  if (!address) throw new Error('No local network address in the link');
  return directSocket(await connectDirect(address));
}
