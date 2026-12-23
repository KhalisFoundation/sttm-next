// Local network ("direct") sync: a phone talks straight to the desktop, with
// no sync server. The desktop's QR code / link carries its address and
// certificate fingerprint after `#`:
//   /control#lan=192.168.1.20:4000&fp=…
//
// The controller page is written against a Socket.IO-like socket;
// `directSocket` gives it one over a direct connection, so the same page
// logic runs either way.

import type { SyncChannel } from '@/util/local-network/channel';
import { parseDirectLink, type DirectAddress } from '@/util/local-network/link';

/** Stands in for the session code on a direct session. */
export const LOCAL_SESSION = 'LOCAL';

/** The desktop's address from the page's URL, or null on a normal (online) visit. */
export const directAddressFromUrl = (): DirectAddress | null =>
  typeof window === 'undefined' ? null : parseDirectLink(window.location.hash);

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
  // Loaded here, so the website's controller never downloads it.
  const { connectDirect } = await import('@/util/local-network/browser-channel');
  return directSocket(await connectDirect(address));
}
