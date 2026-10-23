import { emptyTurnMessage, emptyTurnOffersSupport } from '../ai-turn-notice';

describe('emptyTurnMessage', () => {
  it('says nothing for a turn that answered or is still running', () => {
    expect(emptyTurnMessage({ status: 'answered', message: null })).toBeNull();
    expect(emptyTurnMessage({ status: 'loading', message: null })).toBeNull();
  });

  describe('refusal', () => {
    it('tells an off-topic asker what kind of question works', () => {
      const text = emptyTurnMessage({
        status: 'refused',
        code: 'OUT_OF_SCOPE',
        message: 'Ask a spiritual question that can be grounded in one published Shabad translation.',
      });
      expect(text).toMatch(/Try asking it another way/u);
      expect(text).not.toMatch(/Shabad translation/u);
    });

    it('tells a non-English asker to ask in English', () => {
      expect(
        emptyTurnMessage({ status: 'refused', code: 'UNSUPPORTED_LANGUAGE', message: null }),
      ).toMatch(/English/u);
    });

    it('names each policy refusal plainly', () => {
      expect(
        emptyTurnMessage({ status: 'refused', code: 'PROMPT_INJECTION', message: null }),
      ).toMatch(/change how Khalis AI works/u);
      expect(emptyTurnMessage({ status: 'refused', code: 'FAITH_ATTACK', message: null })).toMatch(
        /attacks Sikhi or any other faith/u,
      );
      expect(emptyTurnMessage({ status: 'refused', code: 'HATE_OR_ABUSE', message: null })).toMatch(
        /hateful or abusive/u,
      );
    });

    it('falls back to the backend message for a code it does not know, then to a generic line', () => {
      expect(
        emptyTurnMessage({ status: 'refused', code: 'NEW_CODE', message: 'Backend says no.' }),
      ).toBe('Backend says no.');
      expect(emptyTurnMessage({ status: 'refused', code: 'NEW_CODE', message: null })).toBe(
        'Khalis AI could not answer this question. Try asking it another way.',
      );
      // A refusal from a backend that predates codes.
      expect(emptyTurnMessage({ status: 'refused', message: null })).toBe(
        'Khalis AI could not answer this question. Try asking it another way.',
      );
    });
  });

  describe('error', () => {
    it('says an outage is temporary when the backend marks it retryable', () => {
      for (const code of [
        'PROVIDER_UNAVAILABLE',
        'CORPUS_INDEX_UNAVAILABLE',
        'SESSION_UNAVAILABLE',
        'AUDIT_UNAVAILABLE',
      ]) {
        expect(
          emptyTurnMessage({
            status: 'error',
            code,
            retryable: true,
            message: 'A required provider is temporarily unavailable.',
          }),
        ).toBe('Khalis AI is temporarily unavailable. Please try again in a moment.');
      }
    });

    it('does not promise a retry will help for an internal error', () => {
      expect(
        emptyTurnMessage({ status: 'error', code: 'INTERNAL_ERROR', retryable: false, message: null }),
      ).toMatch(/try again later/u);
    });

    it('shows a client-composed reason as written', () => {
      expect(
        emptyTurnMessage({
          status: 'error',
          code: 'SHABAD_NOT_FOUND',
          message: 'No shabad with ID 23 was found. Check the number and try again.',
        }),
      ).toBe('No shabad with ID 23 was found. Check the number and try again.');
      expect(
        emptyTurnMessage({ status: 'error', code: 'INVALID_EXPLAIN_COMMAND', message: 'Type /explain…' }),
      ).toBe('Type /explain…');
      expect(
        emptyTurnMessage({ status: 'error', code: 'LOGIN_REQUIRED', message: 'Sign in to use…' }),
      ).toBe('Sign in to use…');
    });

    it('reads a failure with no code as the request not getting through', () => {
      // The raw Error text a client failure carries is not shown.
      expect(
        emptyTurnMessage({ status: 'error', message: 'khalis-ai turn failed: 502' }),
      ).toBe('Khalis AI could not be reached. Check your connection and try again.');
    });
  });

  it('keeps the backend line for no match, with a fallback', () => {
    expect(emptyTurnMessage({ status: 'no_match', message: 'Nothing close enough.' })).toBe(
      'Nothing close enough.',
    );
    expect(emptyTurnMessage({ status: 'no_match', message: null })).toBe(
      'No matching Gurbani was found for this question.',
    );
  });
});

describe('emptyTurnOffersSupport', () => {
  it('offers support where the call could have been wrong', () => {
    expect(emptyTurnOffersSupport({ status: 'refused', code: 'OUT_OF_SCOPE', message: null })).toBe(
      true,
    );
    expect(emptyTurnOffersSupport({ status: 'no_match', message: null })).toBe(true);
    // A code this client does not know, or a refusal from before codes existed.
    expect(emptyTurnOffersSupport({ status: 'refused', code: 'NEW_CODE', message: null })).toBe(true);
    expect(emptyTurnOffersSupport({ status: 'refused', message: null })).toBe(true);
  });

  it('does not where the reason is definite', () => {
    for (const code of ['UNSUPPORTED_LANGUAGE', 'PROMPT_INJECTION', 'FAITH_ATTACK', 'HATE_OR_ABUSE']) {
      expect(emptyTurnOffersSupport({ status: 'refused', code, message: null })).toBe(false);
    }
    expect(
      emptyTurnOffersSupport({ status: 'error', code: 'INTERNAL_ERROR', retryable: false, message: null }),
    ).toBe(false);
    expect(emptyTurnOffersSupport({ status: 'answered', message: null })).toBe(false);
  });
});

describe('emptyTurnMessage for statuses that used to leave the pane empty', () => {
  it('explains the daily limit', () => {
    expect(emptyTurnMessage({ status: 'rate_limited', message: null })).toMatch(/question limit/);
  });
});
