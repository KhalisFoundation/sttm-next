// The commands of the Khalis AI composer (/ask, /find, /explain): picked from
// its dropdown or typed as a slash command. Also the messages and codes for
// the ways they end without an answer.

import type { ConversationTurn } from '@/util/khalis-ai-turn-types';

/** What the composer can be asked to do. `ask` is a grounded question and the
 *  default; the other two are answered by their own endpoints. */
export const KHALIS_AI_COMMAND_NAMES = ['ask', 'find', 'explain'] as const;
export type KhalisAiCommandName = (typeof KHALIS_AI_COMMAND_NAMES)[number];

// A command typed by hand at the start of the text, with whatever follows it.
const TYPED_COMMAND = /^\/(ask|find|explain)(?:\s+([\s\S]*))?$/iu;

interface CommandAndText {
  command: KhalisAiCommandName;
  text: string;
}

/** Text split into its command and what follows it, with `fallback` as the
 *  command when none is typed. */
function splitWith(fallback: KhalisAiCommandName, typed: string): CommandAndText {
  const trimmed = typed.trim();
  const match = TYPED_COMMAND.exec(trimmed);
  if (!match) return { command: fallback, text: trimmed };
  return {
    command: match[1].toLowerCase() as KhalisAiCommandName,
    text: match[2]?.trim() ?? '',
  };
}

/** A stored turn's question, split into its command and the text after it.
 *  A question with no command is an `ask`. */
export const splitCommand = (question: string): CommandAndText => splitWith('ask', question);

/**
 * The question to send for what was typed with `selected` picked in the
 * composer's dropdown. A command typed by hand wins over the dropdown. An ask
 * is sent as plain text (the chat backend knows no `/ask`); find and explain
 * are sent as the slash commands the turn hook already routes.
 */
export function composeQuestion(selected: KhalisAiCommandName, typed: string): string {
  const { command, text } = splitWith(selected, typed);
  if (command === 'ask') return text;
  return text ? `/${command} ${text}` : `/${command}`;
}

/** Placeholder examples for each command, shown in the empty composer. */
export const ASK_EXAMPLE = 'How can I become a better Sikh?';
export const FIND_EXAMPLES = [
  'Find me a shabad by Guru Arjan Dev Ji about Guru Ramdas Ji',
  'Jo mange __ apne te, soyi soyi deve',
  'A shabad that says Waheguru is within everyone and everything',
];
/** Explain takes a Shabad ID. In a chat with a shabad open beside it, sending
 *  it empty explains that one. */
export const EXPLAIN_EXAMPLE = 'A Shabad ID, for example 23';
export const EXPLAIN_EXAMPLE_IN_CHAT = 'A Shabad ID, for example 23. Leave empty for the open Shabad';

/** Another find example than the one showing, picked at random. */
export function nextFindExample(current: number, random: () => number = Math.random): number {
  const step = 1 + Math.floor(random() * (FIND_EXAMPLES.length - 1));
  return (current + step) % FIND_EXAMPLES.length;
}

/** The message shown for an explain turn — a slash command, so the thread reads
 *  as though the user typed it. */
export const explainCommand = (shabadId: number | string) => `/explain ${shabadId}`;

/** Whether a turn is an explain command rather than a grounded question. An
 *  explain turn talks about the shabad already on the page, so nothing that
 *  follows the newest turn's answer (the reading pane, the URL) should move
 *  for it. */
export const isExplainTurn = (turn: Pick<ConversationTurn, 'question'>) =>
  turn.question.startsWith('/explain ');

// "/explain 23" typed into the composer. Anything after the command is taken
// as the id, so "/explain abc" is an invalid command rather than a question
// for the chat backend to refuse. A bare "/explain" means the shabad open on
// the page.
const EXPLAIN_COMMAND = /^\/explain(?:\s+(.*))?$/iu;

export type ExplainCommand = { shabadId: number } | { current: true } | { invalid: true };

/** Reads an explain command out of a typed question; null when it is not one. */
export function parseExplainCommand(question: string): ExplainCommand | null {
  const match = EXPLAIN_COMMAND.exec(question.trim());
  if (!match) return null;
  const arg = match[1]?.trim() ?? '';
  if (!arg) return { current: true };
  return /^\d+$/u.test(arg) ? { shabadId: Number(arg) } : { invalid: true };
}

/** Whether a turn is a find command. Like an explain turn it is answered by
 *  its own endpoint, not the chat backend. */
export const isFindTurn = (turn: Pick<ConversationTurn, 'question' | 'routedToFind'>) =>
  turn.routedToFind === true || /^\/find(?:\s|$)/iu.test(turn.question);

// "/find tu thakur tum peh ardas" typed into the composer. Everything after
// the command is the reader's description of the Shabad.
const FIND_COMMAND = /^\/find(?:\s+([\s\S]*))?$/iu;

export type FindCommand = { query: string } | { invalid: true };

/** Reads a find command out of a typed question; null when it is not one. */
export function parseFindCommand(question: string): FindCommand | null {
  const match = FIND_COMMAND.exec(question.trim());
  if (!match) return null;
  const query = match[1]?.trim() ?? '';
  return query ? { query } : { invalid: true };
}

// Client-side reasons an explain command ends without an explanation. Not
// backend codes: the copy is composed here (it names the id) and shown as-is
// by util/ai-turn-notice.
export const SHABAD_NOT_FOUND = 'SHABAD_NOT_FOUND';
export const INVALID_EXPLAIN_COMMAND = 'INVALID_EXPLAIN_COMMAND';
export const LOGIN_REQUIRED = 'LOGIN_REQUIRED';
export const INVALID_FIND_COMMAND = 'INVALID_FIND_COMMAND';

/** Shown for a bare `/explain` when no single shabad is open to explain. */
export const NO_OPEN_SHABAD_MESSAGE =
  'Open a shabad to explain it, or type /explain followed by a shabad ID — for example, /explain 23.';

/** What a signed-out reader is told when they try to explain a shabad. */
export const LOGIN_REQUIRED_MESSAGE =
  'Sign in to use Explain this Shabad. It is only available to signed-in users.';

/** Shown when a find matched nothing. */
export const FIND_NO_MATCH_MESSAGE =
  'No shabad matched that description. Try other words you remember, or add the raag, writer or Ang.';
