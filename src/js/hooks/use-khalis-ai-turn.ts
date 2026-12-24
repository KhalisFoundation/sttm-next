import { useState, useCallback, useEffect, useRef } from 'react';
import { resetKhalisAiSession, sendTurnFeedback, type TurnFeedback } from '@/util/khalis-ai-api';
import { toKhalisShabadId } from '@/util/khalis-ai-ids';
import { hasSessionToken } from '@/util/auth';
import {
  fetchShabadExplanation,
  ShabadNotFoundError,
} from '@/util/explain-api';
import { cacheExplanation } from '@/util/explain-cache';
import { findShabads } from '@/util/find-api';
import { routeMessage } from '@/util/route-api';
import type { ExplainableShabad } from '@/util/shabad/explainable-shabad';
import { INITIAL, type ConversationTurn } from '@/util/khalis-ai-turn-types';
import { runKhalisAiTurn, runKhalisAiRegeneration } from '@/util/khalis-ai-turn-stream';
import {
  FIND_NO_MATCH_MESSAGE,
  INVALID_EXPLAIN_COMMAND,
  INVALID_FIND_COMMAND,
  LOGIN_REQUIRED,
  LOGIN_REQUIRED_MESSAGE,
  NO_OPEN_SHABAD_MESSAGE,
  SHABAD_NOT_FOUND,
  explainCommand,
  parseExplainCommand,
  parseFindCommand,
} from '@/util/khalis-ai-commands';
import {
  CONVERSATION_AUTH_KEY,
  currentAuthStamp,
  isTerminalStatus,
  loadStoredTurns,
  persistTurns,
} from '@/util/khalis-ai-thread-storage';

// What callers used to import from here, now kept in util/khalis-ai-*.
export type { KhalisAiStatus, KhalisAiTurnState, ConversationTurn } from '@/util/khalis-ai-turn-types';
export {
  FIND_NO_MATCH_MESSAGE,
  INVALID_EXPLAIN_COMMAND,
  INVALID_FIND_COMMAND,
  LOGIN_REQUIRED,
  NO_OPEN_SHABAD_MESSAGE,
  SHABAD_NOT_FOUND,
  explainCommand,
  isExplainTurn,
  isFindTurn,
  parseExplainCommand,
  parseFindCommand,
  type ExplainCommand,
  type FindCommand,
} from '@/util/khalis-ai-commands';

export interface KhalisAiConversation {
  turns: ConversationTurn[];
  /** Latest turn — drives the main reading pane + the answer mirror. */
  currentTurn: ConversationTurn | null;
  /** True once the persisted thread has been read from localStorage. Consumers
   *  that seed the chat (e.g. from a URL) must wait for this so they don't run
   *  before the stored thread is restored. */
  hydrated: boolean;
  /** Append a follow-up to the current chat (reuses the session so the backend
   *  threads conversation context across turns). */
  ask: (question: string) => void;
  /** Begin a fresh chat: drop the backend session and replace the thread. */
  start: (question: string) => void;
  /** Clear the thread and drop the session. */
  reset: () => void;
  /** Append an explain turn: posts `/explain <shabadId>` as the question and
   *  answers it from the explain endpoint rather than the chat backend. Only
   *  the id is sent; the backend looks the shabad up itself. `verse`, when
   *  given, is shown in the message in place of the id. */
  explain: (shabadId: number, verse?: string | null) => void;
  /** Re-ground an existing turn's answer in a different (user-chosen) shabad,
   *  by its banidb ShabadID. Updates that turn in place. No-op if the turn is
   *  unsettled, already grounded there, or its backend identity is unknown. */
  regenerate: (turnId: string, banidbShabadId: string) => void;
  /** Send the reader's vote on a turn's answer to the backend, and keep it
   *  with the turn. Rejects when the backend refuses it (rate limit, session
   *  gone); the turn is left as it was. No-op for a turn with no answer. */
  rate: (turnId: string, feedback: TurnFeedback) => Promise<void>;
  /** A turn routed to /find that the reader wants answered as a question
   *  instead: re-sent to the chat backend in place. No-op for other turns. */
  answerInstead: (turnId: string) => void;
}

function conversationTurnId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Manages a Khalis AI chat as a growing thread of turns. `ask` appends a
// follow-up within the same session; `start` begins a new chat (new session).
// The daily question limit (5/day logged in, 1/day anonymous) is enforced
// server-side (see khalis-ai-quota); a rejected turn comes back as a
// 'rate_limited' turn with a sign-in nudge.
export interface KhalisAiConversationOptions {
  /** The shabad open on the page, which a bare `/explain` explains. Read when
   *  the command is sent; null (or left out) when there is none. */
  currentShabad?: () => ExplainableShabad | null;
}

export function useKhalisAiConversation(
  { currentShabad }: KhalisAiConversationOptions = {},
): KhalisAiConversation {
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  // Latest getter, so the command handlers below keep stable identities.
  const currentShabadRef = useRef(currentShabad);
  currentShabadRef.current = currentShabad;
  const [hydrated, setHydrated] = useState(false);
  // One controller per in-flight turn (keyed by id) so a new follow-up never
  // aborts an earlier turn that is still streaming.
  const controllersRef = useRef<Map<string, AbortController>>(new Map());

  // Restore the persisted thread once on mount (in an effect, not a lazy
  // initializer, so server and client first render the same empty thread).
  //
  // Clear-on-login/logout: if the stored thread's auth stamp no longer matches
  // this load's login state, the visitor logged in or out since it was saved —
  // an anonymous thread and a logged-in thread must not mix, so drop the thread
  // (and the backend session) instead of restoring it. A thread with no stamp
  // (saved before this existed) is grandfathered in and re-stamped, so a deploy
  // doesn't wipe it; its next real login/logout then clears it.
  useEffect(() => {
    const stored = loadStoredTurns();
    let storedStamp: string | null = null;
    try {
      storedStamp = window.localStorage.getItem(CONVERSATION_AUTH_KEY);
    } catch {
      storedStamp = null;
    }
    const authChanged = storedStamp !== null && storedStamp !== currentAuthStamp();
    if (authChanged) {
      resetKhalisAiSession();
      persistTurns([]); // clears the stored thread and re-stamps the new login
    } else {
      if (stored.length) setTurns(stored);
      // Ensure the stamp reflects this login even for a grandfathered thread.
      try {
        window.localStorage.setItem(CONVERSATION_AUTH_KEY, currentAuthStamp());
      } catch {
        // ignore storage failures
      }
    }
    setHydrated(true);
  }, []);

  // Persist settled turns whenever they change — but skip the initial
  // pre-hydration commit (it would clobber storage with the empty starting
  // state). Only terminal turns are stored (a mid-stream 'loading' turn is
  // dropped on load anyway), and a signature guard skips redundant writes so
  // rapid SSE progress events don't each rewrite the whole thread.
  const skipPersistRef = useRef(true);
  const lastPersistedRef = useRef<string | null>(null);
  useEffect(() => {
    if (skipPersistRef.current) {
      skipPersistRef.current = false;
      return;
    }
    const settled = turns.filter((t) => isTerminalStatus(t.status));
    const serialized = JSON.stringify(settled);
    if (serialized === lastPersistedRef.current) return;
    lastPersistedRef.current = serialized;
    persistTurns(settled);
  }, [turns]);

  const runFor = useCallback((id: string, question: string) => {
    const controller = new AbortController();
    controllersRef.current.set(id, controller);
    void runKhalisAiTurn(
      question,
      (state) => {
        setTurns((prev) => prev.map((t) => (t.id === id ? { ...t, ...state } : t)));
      },
      controller.signal,
    ).finally(() => {
      controllersRef.current.delete(id);
    });
  }, []);

  const abortAll = useCallback(() => {
    controllersRef.current.forEach((controller) => controller.abort());
    controllersRef.current.clear();
  }, []);

  // Appends (or, replacing the thread, begins) an explain turn and answers it
  // from the explain endpoint, which bypasses runFor entirely: no tester
  // routing, no legacy fallback, no backend chat session. Only the shabad id
  // is sent; the backend looks up the verses itself.
  //
  // Explaining is for signed-in users only. A signed-out reader still gets the
  // command posted as their message, answered by a sign-in notice in place of
  // the explanation (see KhalisAiEmptyTurn), and nothing is requested.
  const runExplain = useCallback(
    (shabadId: number, replace = false, verse?: string | null) => {
      const id = conversationTurnId();
      const question = explainCommand(shabadId);
      const shown = verse ? { explainVerse: verse } : {};
      if (!hasSessionToken()) {
        const notice: ConversationTurn = {
          id,
          question,
          ...shown,
          ...INITIAL,
          status: 'error',
          code: LOGIN_REQUIRED,
          message: LOGIN_REQUIRED_MESSAGE,
        };
        setTurns((prev) => (replace ? [notice] : [...prev, notice]));
        return;
      }
      const turn: ConversationTurn = { id, question, ...shown, ...INITIAL, status: 'loading' };
      setTurns((prev) => (replace ? [turn] : [...prev, turn]));

      const controller = new AbortController();
      controllersRef.current.set(id, controller);

      fetchShabadExplanation(shabadId, controller.signal)
        .then((explanation) => {
          // The chat shows only the summary; the full article at
          // /explain/<shabadId> reads this back rather than refetching.
          cacheExplanation(shabadId, explanation);
          setTurns((prev) =>
            prev.map((t) =>
              t.id === id
                ? // The shabad explained becomes the turn's shabad, so a
                  // command typed for another shabad brings it into the
                  // reading pane the way an answered question does.
                  { ...t, status: 'answered', explanation, selectedShabadId: String(shabadId) }
                : t,
            ),
          );
        })
        .catch((error: Error) => {
          // Aborted means the thread was cleared or the panel torn down.
          if (error?.name === 'AbortError') return;
          const notFound = error instanceof ShabadNotFoundError;
          setTurns((prev) =>
            prev.map((t) =>
              t.id === id
                ? {
                    ...t,
                    status: 'error',
                    code: notFound ? SHABAD_NOT_FOUND : null,
                    message: notFound
                      ? `No shabad with ID ${shabadId} was found. Check the number and try again.`
                      : error?.message ?? null,
                  }
                : t,
            ),
          );
        })
        .finally(() => {
          controllersRef.current.delete(id);
        });
    },
    [],
  );

  // Answers an existing (loading) turn from the find endpoint. `otherwise`
  // takes over when the find comes back empty or fails (a routed message that
  // was a question after all); without it those show as a no-match or error.
  const findInto = useCallback((id: string, query: string, otherwise?: () => void) => {
    const controller = new AbortController();
    controllersRef.current.set(id, controller);

    findShabads(query, controller.signal)
      .then(({ shabads: found, answer }) => {
        if (found.length === 0 && otherwise) {
          otherwise();
          return;
        }
        setTurns((prev) =>
          prev.map((t) =>
            t.id !== id
              ? t
              : found.length === 0
                ? { ...t, status: 'no_match', message: FIND_NO_MATCH_MESSAGE, foundShabads: [] }
                : // The best match becomes the turn's shabad, so the reading
                  // pane opens it the way an answered question does.
                  {
                    ...t,
                    status: 'answered',
                    foundShabads: found,
                    findAnswer: answer,
                    selectedShabadId: found[0].shabadId,
                    groundedVerseId: found[0].verseId ? Number(found[0].verseId) : null,
                    groundedVerseIds: found[0].verseId ? [Number(found[0].verseId)] : [],
                  },
          ),
        );
      })
      .catch((error: Error) => {
        if (error?.name === 'AbortError') return;
        if (otherwise) {
          otherwise();
          return;
        }
        setTurns((prev) =>
          prev.map((t) =>
            t.id === id ? { ...t, status: 'error', code: null, message: error?.message ?? null } : t,
          ),
        );
      })
      .finally(() => {
        // `otherwise` may have started a new request for this turn.
        if (controllersRef.current.get(id) === controller) controllersRef.current.delete(id);
      });
  }, []);

  // Appends (or, replacing the thread, begins) a find turn and answers it from
  // the find endpoint. Open to every reader: a find is a lookup, not an answer,
  // so it isn't held back for sign-in the way explain is.
  const runFind = useCallback((question: string, query: string, replace: boolean) => {
    const id = conversationTurnId();
    const turn: ConversationTurn = { id, question, ...INITIAL, status: 'loading' };
    setTurns((prev) => (replace ? [turn] : [...prev, turn]));
    findInto(id, query);
  }, [findInto]);

  // With routing on, asks whether a plain message is a question or a search for
  // a Shabad, and answers it the matching way. Every routing failure answers it
  // as a question, as before.
  const routeThenRun = useCallback(
    (id: string, question: string) => {
      const controller = new AbortController();
      controllersRef.current.set(id, controller);
      routeMessage(question, controller.signal)
        .then((routed) => {
          if (controller.signal.aborted) return;
          controllersRef.current.delete(id);
          if (routed.route === 'find') {
            setTurns((prev) => prev.map((t) => (t.id === id ? { ...t, routedToFind: true } : t)));
            // Nothing found: it was probably a question after all, so answer it.
            findInto(id, routed.query, () => {
              setTurns((prev) =>
                prev.map((t) => (t.id === id ? { ...t, routedToFind: false } : t)),
              );
              runFor(id, question);
            });
          } else {
            runFor(id, question);
          }
        })
        .catch(() => {
          // Cancelled while routing (reset or a new chat): the turn is gone.
          controllersRef.current.delete(id);
        });
    },
    [findInto, runFor],
  );

  // Every plain message is routed, signed in or not: find is open to all.
  const send = useCallback(
    (id: string, question: string) => routeThenRun(id, question),
    [routeThenRun],
  );

  // A routed find the reader would rather have answered: replace it with a
  // normal question turn, sent straight to the chat backend.
  const answerInstead = useCallback(
    (turnLocalId: string) => {
      const turn = turnsRef.current.find((t) => t.id === turnLocalId);
      if (!turn?.routedToFind) return;
      controllersRef.current.get(turnLocalId)?.abort();
      controllersRef.current.delete(turnLocalId);
      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnLocalId ? { id: t.id, question: t.question, ...INITIAL, status: 'loading' } : t,
        ),
      );
      runFor(turnLocalId, turn.question);
    },
    [runFor],
  );

  // A typed find command, routed away from the chat backend. Returns false
  // when the question is not one, so the caller sends it on.
  const handleFindCommand = useCallback(
    (question: string, replace: boolean): boolean => {
      const command = parseFindCommand(question);
      if (!command) return false;
      if ('invalid' in command) {
        const turn: ConversationTurn = {
          id: conversationTurnId(),
          question,
          ...INITIAL,
          status: 'error',
          code: INVALID_FIND_COMMAND,
          message: 'Type /find followed by what you remember of the shabad — for example, /find tu thakur tum peh ardas.',
        };
        setTurns((prev) => (replace ? [turn] : [...prev, turn]));
        return true;
      }
      runFind(question, command.query, replace);
      return true;
    },
    [runFind],
  );

  // A typed explain command, routed away from the chat backend. Returns false
  // when the question is not one, so the caller sends it as a question.
  const handleExplainCommand = useCallback(
    (question: string, replace: boolean): boolean => {
      const command = parseExplainCommand(question);
      if (!command) return false;
      if ('invalid' in command) {
        const turn: ConversationTurn = {
          id: conversationTurnId(),
          question,
          ...INITIAL,
          status: 'error',
          code: INVALID_EXPLAIN_COMMAND,
          message: 'Type /explain followed by a shabad ID — for example, /explain 23.',
        };
        setTurns((prev) => (replace ? [turn] : [...prev, turn]));
        return true;
      }
      if ('current' in command) {
        // A bare `/explain`: the shabad open on the page, shown by its verse.
        const open = currentShabadRef.current?.() ?? null;
        if (!open) {
          const turn: ConversationTurn = {
            id: conversationTurnId(),
            question,
            ...INITIAL,
            status: 'error',
            code: INVALID_EXPLAIN_COMMAND,
            message: NO_OPEN_SHABAD_MESSAGE,
          };
          setTurns((prev) => (replace ? [turn] : [...prev, turn]));
          return true;
        }
        runExplain(open.shabadId, replace, open.verse);
        return true;
      }
      // A typed id: shown by its verse when it's the shabad open on the page
      // (only that shabad's verses are at hand), otherwise by the id as typed.
      const open = currentShabadRef.current?.() ?? null;
      const verse = open && Number(open.shabadId) === command.shabadId ? open.verse : undefined;
      runExplain(command.shabadId, replace, verse);
      return true;
    },
    [runExplain],
  );

  const ask = useCallback(
    (question: string) => {
      const q = question.trim();
      if (!q) return;
      if (handleExplainCommand(q, false)) return;
      if (handleFindCommand(q, false)) return;
      const id = conversationTurnId();
      // The daily question limit is enforced server-side (see khalis-ai-quota);
      // the client just sends the turn and renders the 'rate_limited' notice if
      // the server rejects it.
      setTurns((prev) => [...prev, { id, question: q, ...INITIAL, status: 'loading' }]);
      send(id, q);
    },
    [handleExplainCommand, handleFindCommand, send],
  );

  const start = useCallback(
    (question: string) => {
      abortAll();
      resetKhalisAiSession();
      const q = question.trim();
      if (!q) {
        setTurns([]);
        return;
      }
      if (handleExplainCommand(q, true)) return;
      if (handleFindCommand(q, true)) return;
      const id = conversationTurnId();
      setTurns([{ id, question: q, ...INITIAL, status: 'loading' }]);
      send(id, q);
    },
    [abortAll, handleExplainCommand, handleFindCommand, send],
  );

  const reset = useCallback(() => {
    abortAll();
    resetKhalisAiSession();
    setTurns([]);
  }, [abortAll]);

  // The chip's (and the shabad actions menu's) explain: same as a typed
  // `/explain <id>`, shown by `verse` when one is given.
  const explain = useCallback(
    (shabadId: number, verse?: string | null) => {
      runExplain(shabadId, false, verse);
    },
    [runExplain],
  );

  // Latest turns, readable inside the (unmemoized-on-turns) regenerate callback
  // without staleness.
  const turnsRef = useRef(turns);
  turnsRef.current = turns;

  const regenerate = useCallback((turnLocalId: string, banidbShabadId: string) => {
    const turn = turnsRef.current.find((t) => t.id === turnLocalId);
    // Need a settled turn with a known backend identity to regenerate.
    if (!turn || turn.turnId === null || turn.turnVersion === null) return;
    if (turn.status === 'loading') return;
    // Already grounded in this shabad — nothing to do.
    if (turn.status === 'answered' && turn.selectedShabadId === banidbShabadId) return;

    controllersRef.current.get(turnLocalId)?.abort();
    const controller = new AbortController();
    controllersRef.current.set(turnLocalId, controller);

    void runKhalisAiRegeneration(
      turn.turnId,
      turn.turnVersion,
      toKhalisShabadId(banidbShabadId),
      (state) => {
        setTurns((prev) => prev.map((t) => (t.id === turnLocalId ? { ...t, ...state } : t)));
      },
      controller.signal,
    ).finally(() => {
      controllersRef.current.delete(turnLocalId);
    });
  }, []);

  const rate = useCallback(async (turnLocalId: string, feedback: TurnFeedback) => {
    const turn = turnsRef.current.find((t) => t.id === turnLocalId);
    if (!turn?.auditTraceId) return;
    await sendTurnFeedback(turn.auditTraceId, feedback);
    setTurns((prev) => prev.map((t) => (t.id === turnLocalId ? { ...t, feedback } : t)));
  }, []);

  const currentTurn = turns.length > 0 ? turns[turns.length - 1] : null;

  return { turns, currentTurn, hydrated, ask, start, reset, explain, regenerate, rate, answerInstead };
}
