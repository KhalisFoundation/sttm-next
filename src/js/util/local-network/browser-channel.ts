// A direct session connection from a browser (phone or laptop) to the
// desktop over the local network, with no server in between.

import { Emitter, type ChannelEvents, type ChannelStatus, type EndReason, type SyncChannel } from './channel';
import { normalizeFingerprint, type DirectAddress } from './link';
import {
  DIRECT_BYE,
  DIRECT_CHANNEL,
  DIRECT_CLOSE,
  DIRECT_MAX_MESSAGE_BYTES,
  NAME_UFRAG_PREFIX,
  UFRAG_PREFIX,
  desktopAnswer,
  makeUfrag,
  mungeOffer,
} from './sdp';

export interface DirectChannelOptions extends DirectAddress {
  /** How long one attempt waits for the connection to open. Default 10 s. */
  connectTimeoutMs?: number;
  /** How long a dropped connection keeps retrying before the session counts as gone. Default 2 min. */
  giveUpAfterMs?: number;
  /** Wait between retries. Default 2 s. */
  retryEveryMs?: number;
  /** For tests or other runtimes; defaults to the browser's. */
  RTCPeerConnection?: typeof RTCPeerConnection;
}

/** Opens one connection to the desktop. Resolves with its open data channel. */
async function open(
  { host, port, fingerprint, byName, connectTimeoutMs = 10_000, RTCPeerConnection: PC = globalThis.RTCPeerConnection }: DirectChannelOptions,
): Promise<{ pc: RTCPeerConnection; dc: RTCDataChannel }> {
  if (!PC) throw new Error('This browser has no WebRTC');
  if (!normalizeFingerprint(fingerprint)) throw new Error('Not a certificate fingerprint');
  const ufrag = makeUfrag(byName ? NAME_UFRAG_PREFIX : UFRAG_PREFIX);
  const pc = new PC({ iceServers: [] });
  const dc = pc.createDataChannel(DIRECT_CHANNEL.label, { negotiated: true, id: DIRECT_CHANNEL.id });
  try {
    const offer = await pc.createOffer();
    await pc.setLocalDescription({ type: 'offer', sdp: mungeOffer(offer.sdp ?? '', ufrag) });
    await pc.setRemoteDescription({ type: 'answer', sdp: desktopAnswer(host, port, fingerprint, ufrag) });
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('The desktop did not answer')), connectTimeoutMs);
      dc.onopen = () => {
        clearTimeout(timer);
        resolve();
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') {
          clearTimeout(timer);
          // A wrong fingerprint ends here too: someone else answered.
          reject(new Error("Couldn't connect to the desktop"));
        }
      };
    });
    return { pc, dc };
  } catch (error) {
    pc.close();
    throw error;
  }
}

class DirectChannel extends Emitter<ChannelEvents> implements SyncChannel {
  status: ChannelStatus = 'connecting';
  endReason: EndReason | undefined;
  private pc: RTCPeerConnection | undefined;
  private dc: RTCDataChannel | undefined;
  private giveUpTimer: ReturnType<typeof setTimeout> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: DirectChannelOptions) {
    super();
  }

  adopt(pc: RTCPeerConnection, dc: RTCDataChannel) {
    this.pc = pc;
    this.dc = dc;
    dc.onmessage = ({ data }) => {
      if (typeof data !== 'string' || data.length > DIRECT_MAX_MESSAGE_BYTES) return;
      let message: unknown;
      try {
        message = JSON.parse(data);
      } catch {
        return;
      }
      if ((message as { type?: unknown })?.type === DIRECT_CLOSE.type) return this.end('ended');
      this.emit('message', message);
    };
    const dropped = () => {
      if (this.pc !== pc || this.status === 'ended') return;
      this.pc = undefined;
      this.dc = undefined;
      pc.close();
      this.lost();
    };
    dc.onclose = dropped;
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected' || pc.connectionState === 'closed') {
        dropped();
      }
    };
    this.stopTimers();
    this.setStatus('connected');
  }

  // The desktop dropped (Wi-Fi blip, desktop restarting): retry every few
  // seconds; after too long, the session counts as gone.
  private lost() {
    this.setStatus('reconnecting');
    this.giveUpTimer ??= setTimeout(() => this.end('unreachable'), this.options.giveUpAfterMs ?? 2 * 60_000);
    const retry = () => {
      if (this.status !== 'reconnecting') return;
      open(this.options).then(
        ({ pc, dc }) => (this.status === 'reconnecting' ? this.adopt(pc, dc) : pc.close()),
        () => {
          this.retryTimer = setTimeout(retry, this.options.retryEveryMs ?? 2000);
        },
      );
    };
    this.retryTimer = setTimeout(retry, this.options.retryEveryMs ?? 2000);
  }

  send(message: object): boolean {
    if (this.status !== 'connected' || this.dc?.readyState !== 'open') return false;
    this.dc.send(JSON.stringify(message));
    return true;
  }

  close(): void {
    try {
      if (this.dc?.readyState === 'open') this.dc.send(JSON.stringify(DIRECT_BYE));
    } catch {
      // closing anyway
    }
    this.end('closed');
  }

  private end(reason: EndReason) {
    if (this.status === 'ended') return;
    this.stopTimers();
    this.endReason = reason;
    this.pc?.close();
    this.pc = undefined;
    this.dc = undefined;
    this.setStatus('ended', reason);
    this.removeAllListeners();
  }

  private setStatus(status: ChannelStatus, reason?: EndReason) {
    if (this.status === status) return;
    this.status = status;
    this.emit('status', status, reason);
  }

  private stopTimers() {
    clearTimeout(this.giveUpTimer);
    clearTimeout(this.retryTimer);
    this.giveUpTimer = undefined;
    this.retryTimer = undefined;
  }
}

/**
 * Connects straight to a desktop on the local network. Resolves once
 * connected; rejects if the desktop can't be reached (not on this network,
 * a network that keeps devices apart, or a wrong fingerprint).
 */
export async function connectDirect(options: DirectChannelOptions): Promise<SyncChannel> {
  const { pc, dc } = await open(options);
  const channel = new DirectChannel(options);
  channel.adopt(pc, dc);
  return channel;
}
