'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PrimaryButton, Icon, Skeleton, SimpleSelect } from '@khalisfoundation/sikhi-ui';

import { KhalisAiExplainProgress } from '@/components/KhalisAiExplainProgress';
import { ShabadExplain } from '@/components/ShabadExplain/ShabadExplain';
import { ROUTES } from '@/routes';
import { toShabadURL } from '@/util';
import { clickEvent, pageView, ACTIONS } from '@/util/analytics';
import { hasSessionToken, loginWithSso } from '@/util/auth';
import {
  fetchShabadExplanation,
  loadExplainVerses,
  ShabadNotFoundError,
  type ShabadExplanation,
} from '@/util/explain-api';
import { cacheExplanation, readCachedExplanation } from '@/util/explain-cache';
import {
  DEFAULT_EXPLAIN_SOURCE,
  EXPLAIN_MODE_OPTIONS,
  EXPLAIN_SOURCE_OPTIONS,
  useExplainMode,
  type ExplainMode,
} from '@/util/khalis-ai-preferences';

interface ExplainProps {
  shabadId: number;
}

type ExplainState =
  | { status: 'loading' }
  | { status: 'ready'; explanation: ShabadExplanation }
  | { status: 'login_required' }
  | { status: 'not_found' }
  | { status: 'error'; message: string | null };

/**
 * /explain/<shabadId>: a Shabad's Khalis AI explanation as a full article.
 *
 * Reached from the "Continue reading" on an explain turn in the chat, which has
 * already fetched the explanation and cached it — so the usual path renders
 * straight from the cache. A shared link or a cleared browser has no cache,
 * and then the page runs the same request the chat would (banidb verses →
 * explain endpoint) and caches the result itself.
 *
 * Explaining is for signed-in users only (the same gate the chat's explain
 * turn applies): signed out, the page asks for a sign-in that returns here,
 * and requests nothing — not even the cache is read.
 *
 * Two choices sit in the header: whose teeka the explanation follows (only
 * Prof. Sahib Singh's for now) and who it is written for. The persona is
 * the reader's standing preference (see khalis-ai-preferences) — changing it
 * re-runs the request in that mode, and the chat's explain uses it too.
 */
const Explain: React.FC<ExplainProps> = ({ shabadId }) => {
  const router = useRouter();
  const [state, setState] = useState<ExplainState>({ status: 'loading' });
  // Bumped by "Try again" so the effect re-runs the request.
  const [attempt, setAttempt] = useState(0);
  const [mode, setMode] = useExplainMode();

  useEffect(() => {
    pageView(`${ROUTES.EXPLAIN}/${shabadId}`);
  }, [shabadId]);

  useEffect(() => {
    if (!hasSessionToken()) {
      setState({ status: 'login_required' });
      return undefined;
    }

    const cached = readCachedExplanation(shabadId, mode);
    if (cached) {
      setState({ status: 'ready', explanation: cached });
      return undefined;
    }

    setState({ status: 'loading' });
    const controller = new AbortController();
    loadExplainVerses(shabadId, controller.signal)
      .then((verses) => fetchShabadExplanation(shabadId, verses, controller.signal, mode))
      .then((explanation) => {
        cacheExplanation(shabadId, explanation, mode);
        setState({ status: 'ready', explanation });
      })
      .catch((error: Error) => {
        if (error?.name === 'AbortError') return;
        setState(
          error instanceof ShabadNotFoundError
            ? { status: 'not_found' }
            : { status: 'error', message: error?.message ?? null },
        );
      });
    return () => controller.abort();
  }, [shabadId, mode, attempt]);

  const changeMode = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const next = event.target.value as ExplainMode;
    clickEvent({ action: ACTIONS.EXPLAIN_PERSONA_CHANGED, label: `${next}:shabad:${shabadId}` });
    setMode(next);
  };

  const backToShabad = () => {
    clickEvent({ action: ACTIONS.EXPLAIN_BACK_TO_SHABAD_CLICKED, label: `shabad:${shabadId}` });
    router.push(toShabadURL({ shabad: { shabadId } }));
  };

  const backButton = (
    <PrimaryButton
      variant="outline"
      size="sm"
      shape="circle"
      type="button"
      className="explain-page__back"
      leftIcon={<Icon name="arrow-left" className="sui-icon--sm" />}
      onClick={backToShabad}
    >
      Back to Shabad
    </PrimaryButton>
  );

  // The first Gurmukhi line stands as the article's title once the explanation
  // is in; until then (and for a shabad with no verses) a plain label does —
  // ids are never shown.
  const firstLine =
    state.status === 'ready' ? state.explanation.passages[0]?.gurmukhi[0] : undefined;

  // The browser tab too: the line once it is known, never the id.
  useEffect(() => {
    document.title = `${firstLine ? `${firstLine} explained` : 'Shabad explained'} - SikhiToTheMax`;
  }, [firstLine]);

  return (
    <main className="explain-page">
      <header className="explain-page__header">
        <div className="explain-page__toolbar">{backButton}</div>
        <p className="explain-page__eyebrow">Khalis AI · Shabad explained</p>
        {firstLine ? (
          <h1 className="explain-page__title explain-page__title--gurmukhi">{firstLine}</h1>
        ) : (
          <h1 className="explain-page__title">Shabad explained</h1>
        )}
        <p className="explain-page__meta">
          An explanation to read alongside the Shabad and the teeka, not in
          place of them.
        </p>
        <div className="explain-page__controls">
          {/* One source for now; the disabled option says more are on the
              way. Not sent — the endpoint has no source parameter yet. */}
          <div className="explain-page__control">
            <label className="explain-page__control-label" htmlFor="explain-source">
              Source
            </label>
            <SimpleSelect
              id="explain-source"
              variant="bordered"
              selectSize="sm"
              shape="rounded"
              options={EXPLAIN_SOURCE_OPTIONS}
              value={DEFAULT_EXPLAIN_SOURCE}
              onChange={() => undefined}
            />
          </div>
          <div className="explain-page__control">
            <label className="explain-page__control-label" htmlFor="explain-persona">
              Persona
            </label>
            <SimpleSelect
              id="explain-persona"
              variant="bordered"
              selectSize="sm"
              shape="rounded"
              options={EXPLAIN_MODE_OPTIONS}
              value={mode}
              onChange={changeMode}
            />
          </div>
        </div>
      </header>

      {/* The same paced status the chat shows for an explain turn (the
          endpoint streams no progress); it carries its own live region. */}
      {state.status === 'loading' && (
        <div className="explain-page__state">
          <KhalisAiExplainProgress className="explain-page__progress" />
          <Skeleton count={4} width="100%" />
        </div>
      )}

      {state.status === 'login_required' && (
        <div className="explain-page__state explain-page__state--error" role="alert">
          <p className="explain-page__state-text">
            Sign in to use Explain this Shabad. It is only available to signed-in users.
          </p>
          <PrimaryButton
            variant="default"
            size="sm"
            shape="circle"
            type="button"
            onClick={() => loginWithSso()}
          >
            Sign in to continue
          </PrimaryButton>
        </div>
      )}

      {state.status === 'not_found' && (
        <div className="explain-page__state explain-page__state--error" role="alert">
          <p className="explain-page__state-text">
            This Shabad was not found. Go back and open it again.
          </p>
        </div>
      )}

      {state.status === 'error' && (
        <div className="explain-page__state explain-page__state--error" role="alert">
          <p className="explain-page__state-text">
            The explanation couldn&apos;t be prepared right now.
            {state.message ? ` (${state.message})` : ''}
          </p>
          <PrimaryButton
            variant="outline"
            size="sm"
            shape="circle"
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Try again
          </PrimaryButton>
        </div>
      )}

      {state.status === 'ready' && (
        <>
          <ShabadExplain explanation={state.explanation} />
          <footer className="explain-page__footer">{backButton}</footer>
        </>
      )}
    </main>
  );
};

export default Explain;
