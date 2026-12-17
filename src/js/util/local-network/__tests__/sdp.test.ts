// The connection details the browser writes on the desktop's behalf.
import { NAME_UFRAG_PREFIX, UFRAG_PREFIX, desktopAnswer, makeUfrag } from '../sdp';

const FP = 'E118F6E989A649F3F7BCEF29ED506B59C30ACA195F1402A095B41AE0A210A5E8';

describe('local network connection details', () => {
  it('tells the desktop whether the phone came by QR code or by typed name', () => {
    expect(makeUfrag()).toMatch(/^sttm\+v1\+[0-9a-f]{32}$/);
    expect(makeUfrag(NAME_UFRAG_PREFIX)).toMatch(/^sttm\+v1n\+[0-9a-f]{32}$/);
    expect(UFRAG_PREFIX).not.toBe(NAME_UFRAG_PREFIX);
  });

  it("points at the desktop's .local name and checks its certificate", () => {
    const answer = desktopAnswer('sttm-k7p2.local', 4000, FP, makeUfrag(NAME_UFRAG_PREFIX));
    expect(answer).toContain('a=candidate:1 1 UDP 2130706431 sttm-k7p2.local 4000 typ host');
    expect(answer).toContain(`a=fingerprint:sha-256 ${FP.match(/../g)!.join(':')}`);
  });
});
