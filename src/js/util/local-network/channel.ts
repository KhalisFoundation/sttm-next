// A session connection, whichever way it travels: through sttm-api (online)
// or straight to the desktop over the local network (direct). The presenter,
// controller and viewer only ever talk to this.

/** Where the connection is. */
export type ChannelStatus =
  /** Still opening. */
  | 'connecting'
  /** Open: messages go through. */
  | 'connected'
  /** Dropped; trying to come back by itself. Messages sent now are dropped. */
  | 'reconnecting'
  /** The session is over; this connection won't come back. */
  | 'ended';

/** Why a session ended, as far as this side can tell. */
export type EndReason =
  /** The desktop (or server) ended it. */
  | 'ended'
  /** The server refused the code when reconnecting: it no longer has the session. */
  | 'refused'
  /** Couldn't reach it for too long. */
  | 'unreachable'
  /** This side closed it. */
  | 'closed';

/** One side of a session, identified on the desktop's side of a direct session. */
export type PeerId = string;

export interface ChannelEvents {
  /** A message arrived. `from` is set on the desktop's side of a direct session. */
  message: (message: unknown, from?: PeerId) => void;
  status: (status: ChannelStatus, reason?: EndReason) => void;
  /** A device joined (direct desktop side only): send it the current screen. */
  peer: (peer: PeerId) => void;
}

export interface SyncChannel {
  readonly status: ChannelStatus;
  /** Why it ended, once `status` is 'ended'. */
  readonly endReason: EndReason | undefined;
  /**
   * Sends a message to everyone on the session (online: the server passes it
   * to every socket, this one included), or only to `to` where the channel
   * can (direct). Returns false when it was dropped because the connection
   * isn't open: sending later would replay stale taps all at once.
   */
  send(message: object, to?: PeerId): boolean;
  on<E extends keyof ChannelEvents>(event: E, listener: ChannelEvents[E]): () => void;
  /** Leaves the session (doesn't end it for others). */
  close(): void;
}

/** A tiny typed event emitter, so the package has no dependencies. */
export class Emitter<Events extends { [K in keyof Events]: (...args: never[]) => void }> {
  private listeners = new Map<keyof Events, Set<Events[keyof Events]>>();

  on<E extends keyof Events>(event: E, listener: Events[E]): () => void {
    let set = this.listeners.get(event);
    if (!set) this.listeners.set(event, (set = new Set()));
    set.add(listener);
    return () => set.delete(listener);
  }

  protected emit<E extends keyof Events>(event: E, ...args: Parameters<Events[E]>): void {
    for (const listener of [...(this.listeners.get(event) ?? [])]) {
      try {
        (listener as (...a: Parameters<Events[E]>) => void)(...args);
      } catch (error) {
        // One app handler throwing mustn't stop the others or the connection.
        queueMicrotask(() => {
          throw error;
        });
      }
    }
  }

  protected removeAllListeners(): void {
    this.listeners.clear();
  }
}
