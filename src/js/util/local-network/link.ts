// A direct session's address: where the desktop listens on the local network
// and the fingerprint of its key. Phones get it from the desktop's QR code or
// link, after `#`, so it never leaves the phone (no server sees it).
//
//   https://www.sikhitothemax.org/sync#lan=192.168.1.20:4000&fp=E118F6…A5E8
//
// Or by the desktop's short name, which it announces on the Wi-Fi as
// sttm-<name>.local. A typed name carries no fingerprint, so it uses the
// certificate every desktop shares (see NAME_FINGERPRINT):
//
//   https://www.sikhitothemax.org/sync#local=k7p2

export interface DirectAddress {
  /** The desktop's IPv4 address on the local network. */
  host: string;
  /** Its UDP port. */
  port: number;
  /** SHA-256 fingerprint of its certificate, as 64 hex digits (any case, colons optional). */
  fingerprint: string;
  /** Reached by its typed name: the desktop answers with the shared certificate. */
  byName?: boolean;
}

/**
 * The certificate every desktop uses for connections by typed name. It's
 * public, so it only proves the other end is an STTM desktop, not which one:
 * QR codes and links carry each desktop's own fingerprint for that.
 */
export const NAME_FINGERPRINT = '233E62F4B2122C2482E1851D605BC6C4366209C441A2E30EC61F955EA8766777';
/** The UDP port desktops listen on for local sync. */
export const DIRECT_PORT = 4000;

/** "K7P2 ", "sttm-k7p2.local" → "k7p2"; null when it isn't a desktop name. */
export function normalizeDesktopName(typed: string): string | null {
  const name = typed.trim().toLowerCase().replace(/^sttm-/, '').replace(/\.local$/, '');
  return /^[a-z0-9]{4}$/.test(name) ? name : null;
}

/** The address for a desktop's short name. */
export const addressForName = (name: string): DirectAddress => ({
  host: `sttm-${name}.local`,
  port: DIRECT_PORT,
  fingerprint: NAME_FINGERPRINT,
  byName: true,
});

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
/** A desktop's announced name on the Wi-Fi, e.g. "sttm-k7p2.local". */
const LOCAL_NAME = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.local$/;
const isDesktopHost = (host: string) => IPV4.test(host) || LOCAL_NAME.test(host);

/** 64 uppercase hex digits, or null when it isn't a SHA-256 fingerprint. */
export function normalizeFingerprint(fingerprint: string): string | null {
  const hex = fingerprint.replace(/:/g, '').toUpperCase();
  return /^[0-9A-F]{64}$/.test(hex) ? hex : null;
}

/** "AA:BB:…" as WebRTC's SDP writes it. */
export const fingerprintForSdp = (fingerprint: string): string =>
  (normalizeFingerprint(fingerprint) ?? '').match(/../g)?.join(':') ?? '';

/** The part after `#`: `lan=<host>:<port>&fp=<hex>`. */
export function directLinkParams({ host, port, fingerprint }: DirectAddress): string {
  const fp = normalizeFingerprint(fingerprint);
  if (!isDesktopHost(host) || !Number.isInteger(port) || port < 1 || port > 65535 || !fp) {
    throw new Error('Not a direct address');
  }
  return `lan=${host}:${port}&fp=${fp}`;
}

/** A link to a page with the direct address after `#`. */
export const directLink = (pageUrl: string, address: DirectAddress): string =>
  `${pageUrl.replace(/#.*$/, '')}#${directLinkParams(address)}`;

/**
 * The direct address in a link, its `#…` part or `location.hash`, or null
 * when there isn't a valid one.
 */
export function parseDirectLink(linkOrHash: string): DirectAddress | null {
  const hash = linkOrHash.includes('#') ? linkOrHash.slice(linkOrHash.indexOf('#') + 1) : linkOrHash;
  const params = new URLSearchParams(hash);
  const name = normalizeDesktopName(params.get('local') ?? '');
  if (name) return addressForName(name);
  const lan = params.get('lan');
  const fingerprint = normalizeFingerprint(params.get('fp') ?? '');
  const match = lan?.toLowerCase().match(/^([a-z0-9.-]+):(\d{1,5})$/);
  if (!match || !fingerprint) return null;
  const [, host = '', portText = ''] = match;
  const port = Number(portText);
  if (!isDesktopHost(host) || port < 1 || port > 65535) return null;
  return { host, port, fingerprint };
}
