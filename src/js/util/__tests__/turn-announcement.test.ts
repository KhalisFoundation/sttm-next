import { emptyTurnMessage, turnAnnouncement } from '../ai-turn-notice';

describe('turnAnnouncement', () => {
  it('says nothing before a turn or while it runs', () => {
    expect(turnAnnouncement(undefined)).toBe('');
    expect(turnAnnouncement({ status: 'loading', message: null })).toBe('');
  });

  it('says the answer is ready', () => {
    expect(turnAnnouncement({ status: 'answered', message: null })).toBe('Answer ready.');
  });

  it('reads the message shown in place of an answer', () => {
    const turn = { status: 'no_match', message: 'Nothing in Gurbani matched.' };
    expect(turnAnnouncement(turn)).toBe(emptyTurnMessage(turn));
    expect(turnAnnouncement(turn)).not.toBe('');
  });
});
