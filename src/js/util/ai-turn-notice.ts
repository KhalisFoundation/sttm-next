// What to tell the reader when a turn ends without an answer, from the
// backend's outcome and code. Written in the reader's terms rather than the
// backend's: the two refusals an ordinary question can hit (OUT_OF_SCOPE,
// UNSUPPORTED_LANGUAGE) say what to do next; the policy refusals say plainly
// what Khalis AI will not do; an outage says whether trying again will help.

const REFUSAL_MESSAGES: Record<string, string> = {
  OUT_OF_SCOPE:
    'Khalis AI answers spiritual questions from Gurbani, and this one did not read as one. ' +
    'Try asking it another way — for example, what Gurbani says about a feeling, a struggle, or a practice.',
  UNSUPPORTED_LANGUAGE:
    'Khalis AI can only take questions in English for now. Please ask again in English.',
  PROMPT_INJECTION:
    'That request cannot be used to change how Khalis AI works. Ask a question about Gurbani instead.',
  FAITH_ATTACK: 'Khalis AI cannot help with content that attacks Sikhi or any other faith.',
  HATE_OR_ABUSE: 'Khalis AI cannot help with hateful or abusive content.',
};

const REFUSAL_FALLBACK = 'Khalis AI could not answer this question. Try asking it another way.';
const NO_MATCH_FALLBACK = 'No matching Gurbani was found for this question.';

// A retryable error is one of the backend's providers being down; the reader
// can do nothing but wait, so the copy says how long.
const ERROR_RETRYABLE = 'Khalis AI is temporarily unavailable. Please try again in a moment.';
const ERROR_INTERNAL =
  'Something went wrong and this question could not be answered. Please try again later.';
// No code means the failure happened before a backend reply — the request
// never got through, or the stream broke.
const ERROR_UNREACHABLE = 'Khalis AI could not be reached. Check your connection and try again.';

// Codes the client itself sets on an error turn, with the reader's message
// already in `message` (see SHABAD_NOT_FOUND / INVALID_EXPLAIN_COMMAND /
// INVALID_FIND_COMMAND / LOGIN_REQUIRED in hooks/use-khalis-ai-turn).
const CLIENT_CODES = new Set([
  'SHABAD_NOT_FOUND',
  'INVALID_EXPLAIN_COMMAND',
  'INVALID_FIND_COMMAND',
  'LOGIN_REQUIRED',
]);

// The slice of a turn's state this reads (see KhalisAiTurnState).
interface EmptyTurn {
  status: string;
  code?: string | null;
  message: string | null;
  retryable?: boolean;
}

// The message shown in place of an answer for a turn that ended without one.
// Returns null for a turn that answered (or is still running).
export function emptyTurnMessage(turn: EmptyTurn): string | null {
  switch (turn.status) {
    case 'refused':
      return (turn.code && REFUSAL_MESSAGES[turn.code]) || turn.message || REFUSAL_FALLBACK;
    case 'no_match':
      return turn.message || NO_MATCH_FALLBACK;
    case 'error':
      // A client-side reason (an explain command that found no shabad, was
      // not a valid command, or needs a sign-in) is composed for the reader,
      // id and all.
      if (turn.code && CLIENT_CODES.has(turn.code)) return turn.message || ERROR_INTERNAL;
      // The backend's error message (and the raw Error text a client failure
      // carries) is written for a log, not a reader — the code decides.
      if (!turn.code) return ERROR_UNREACHABLE;
      return turn.retryable ? ERROR_RETRYABLE : ERROR_INTERNAL;
    default:
      return null;
  }
}

// Whether the turn is one the reader might reasonably think should have been
// answered — an off-topic call is a model judgement that can be wrong, as is
// finding no match — so the message offers a way to say so. A language,
// policy, or outage message is not that: the reason is definite and the copy
// already says what to do.
export function emptyTurnOffersSupport(turn: EmptyTurn): boolean {
  if (turn.status === 'no_match') return true;
  if (turn.status !== 'refused') return false;
  return !turn.code || turn.code === 'OUT_OF_SCOPE' || !(turn.code in REFUSAL_MESSAGES);
}

/** What screen readers hear when the newest turn settles: that the answer is
 *  ready, or the message shown in its place. Nothing while it is running. */
export function turnAnnouncement(turn?: EmptyTurn): string {
  if (!turn || turn.status === 'loading' || turn.status === 'idle') return '';
  if (turn.status === 'answered') return 'Answer ready.';
  return emptyTurnMessage(turn) ?? '';
}
