// The connection details the browser writes on the desktop's behalf.
import { desktopAnswer, makeUfrag } from '../sdp';

const FP = 'E118F6E989A649F3F7BCEF29ED506B59C30ACA195F1402A095B41AE0A210A5E8';

describe('local network connection details', () => {
  it('marks its connection as a local sync one', () => {
    expect(makeUfrag()).toMatch(/^sttm\+v1\+[0-9a-f]{32}$/);
  });

  it("points at the desktop's address and checks its certificate", () => {
    const answer = desktopAnswer('192.168.1.20', 4000, FP, makeUfrag());
    expect(answer).toContain('a=candidate:1 1 UDP 2130706431 192.168.1.20 4000 typ host');
    expect(answer).toContain(`a=fingerprint:sha-256 ${FP.match(/../g)!.join(':')}`);
  });
});
