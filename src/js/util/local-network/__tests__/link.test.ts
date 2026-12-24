// The addresses phones use to reach a desktop on the same Wi-Fi.
import { parseDirectLink } from '@/util/local-network';

const FP = 'E118F6E989A649F3F7BCEF29ED506B59C30ACA195F1402A095B41AE0A210A5E8';

describe('local network links', () => {
  it('reads the address and fingerprint from a desktop QR code link', () => {
    expect(parseDirectLink(`http://192.168.1.20:4000/control#lan=192.168.1.20:4000&fp=${FP}`)).toEqual({
      host: '192.168.1.20',
      port: 4000,
      fingerprint: FP,
    });
  });

  it('only connects to IP addresses, never to a name', () => {
    expect(parseDirectLink(`#lan=example.com:4000&fp=${FP}`)).toBeNull();
    expect(parseDirectLink(`#lan=sttm-k7p2.local:4000&fp=${FP}`)).toBeNull();
    expect(parseDirectLink('#local=k7p2')).toBeNull();
  });
});
