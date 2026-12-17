// The addresses phones use to reach a desktop on the same Wi-Fi.
import {
  DIRECT_PORT,
  NAME_FINGERPRINT,
  normalizeDesktopName,
  parseDirectLink,
} from '@/util/local-network';

const FP = 'E118F6E989A649F3F7BCEF29ED506B59C30ACA195F1402A095B41AE0A210A5E8';

describe('local network links', () => {
  it('reads the address and fingerprint from a desktop QR code link', () => {
    expect(parseDirectLink(`https://www.sikhitothemax.org/sync#lan=192.168.1.20:4000&fp=${FP}`)).toEqual({
      host: '192.168.1.20',
      port: 4000,
      fingerprint: FP,
    });
  });

  it('reaches a typed desktop name at its .local address with the shared certificate', () => {
    expect(parseDirectLink('#local=K7P2')).toEqual({
      host: 'sttm-k7p2.local',
      port: DIRECT_PORT,
      fingerprint: NAME_FINGERPRINT,
      byName: true,
    });
  });

  it('accepts a desktop name however it is typed', () => {
    expect(normalizeDesktopName(' K7P2 ')).toBe('k7p2');
    expect(normalizeDesktopName('sttm-k7p2.local')).toBe('k7p2');
  });

  it('turns down anything that is not a four-character desktop name', () => {
    expect(normalizeDesktopName('k7p')).toBeNull();
    expect(normalizeDesktopName('k7p2x')).toBeNull();
    expect(normalizeDesktopName('k7-2')).toBeNull();
    expect(parseDirectLink('#local=k7p')).toBeNull();
  });

  it("only connects to IP addresses and .local names, never to a website's name", () => {
    expect(parseDirectLink(`#lan=example.com:4000&fp=${FP}`)).toBeNull();
    expect(parseDirectLink(`#lan=sttm-k7p2.local:4000&fp=${FP}`)?.host).toBe('sttm-k7p2.local');
  });
});
