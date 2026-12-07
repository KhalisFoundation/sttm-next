import React from 'react';
import { UnicodeText, PrimaryButton, Icon } from '@khalisfoundation/sikhi-ui';
import { KhalisAiEmptyTurn } from '../KhalisAiEmptyTurn';
import { KhalisAiSupportNotice } from '../KhalisAiSupportNotice';
import { KhalisAiExplainProgress } from '@/components/KhalisAiExplainProgress';
import { KhalisAiThinking } from '@/components/KhalisAiThinking';
import { useShabadContext } from '@/hooks';
import {
  type ConversationTurn,
  isExplainTurn,
  isFindTurn,
} from '@/hooks/use-khalis-ai-turn';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { ShabadExplainPreview } from '@/components/ShabadExplain/ShabadExplainPreview';
import { KhalisAiFeedback } from '../KhalisAiFeedback';
import { KhalisAiRateLimitNotice } from '../KhalisAiRateLimitNotice';
import { AIAnswerCard } from './AIAnswerCard';
import { AIShabadCard } from './AIShabadCard';
import { FindResults } from './FindResults';

/**
 * Under an answer: a way into the whole Shabad it was drawn from, as an
 * explain turn (`/explain <shabadId>`) appended to the thread. Hidden while
 * a turn is generating, as the composer is.
 */
const AITurnExplain: React.FC<{ turn: ConversationTurn; busy: boolean }> = ({ turn, busy }) => {
  const { explainShabad } = useShabadContext();
  const shabadId = Number(turn.selectedShabadId);
  if (busy || !turn.answer || !Number.isSafeInteger(shabadId) || shabadId <= 0) return null;

  return (
    <div className="khalis-ai-chat__explain">
      <PrimaryButton
        variant="outline"
        size="sm"
        shape="circle"
        type="button"
        className="khalis-ai-chat__command"
        leftIcon={<Icon name="sparkles" className="sui-icon--sm" />}
        onClick={() => {
          clickEvent({ action: ACTIONS.EXPLAIN_SHABAD_CLICKED, label: `answer:${shabadId}` });
          explainShabad(shabadId);
        }}
      >
        Go deeper into this Shabad
      </PrimaryButton>
    </div>
  );
};

const AITurnRelated: React.FC<{ turn: ConversationTurn }> = ({ turn }) => {
  // relatedShabadIds already excludes the selected shabad; `?? []` also guards
  // turns persisted before this field existed (same as groundedVerseIds above).
  const ids = (turn.relatedShabadIds ?? []).filter((id) => id !== turn.selectedShabadId);
  if (ids.length === 0) return null;
  return (
    <>
      <p className="search-side-panel__other-answers">Other Shabads that answer:</p>
      <div className="khalis-ai-chat__related">
        {ids.map((id) => (
          <AIShabadCard
            key={id}
            shabadId={id}
            turnLocalId={turn.id}
            preferVerseId={turn.relatedVerseIds?.[id]}
          />
        ))}
      </div>
    </>
  );
};

export const AITurn: React.FC<{ turn: ConversationTurn; busy: boolean }> = ({ turn, busy }) => {
  // A turn that ended without an answer: no match, refused, or an error.
  const isTerminalEmpty =
    turn.status === 'no_match' || turn.status === 'refused' || turn.status === 'error';

  return (
    <div className="khalis-ai-chat__turn">
      <div className="khalis-ai-chat__message khalis-ai-chat__message--user">
        {/* An explain turn for the shabad open on the page reads by its verse
            rather than its numeric id. */}
        {turn.explainVerse ? (
          <>
            /explain <UnicodeText>{turn.explainVerse}</UnicodeText>
          </>
        ) : (
          turn.question
        )}
      </div>
      <div className="khalis-ai-chat__message khalis-ai-chat__message--assistant">
        {/* The turn's status while it streams (bouncing dots and the current
            stage, with the trail growing a step at a time behind it) and,
            once the answer lands, the collapsed record of how it was reached.
            Outside the status branch below so it stays put across that
            change. An explain turn answers from its own endpoint and streams
            no progress, so while it runs its status is paced on the client
            instead, and nothing is kept once the explanation lands. */}
        {isExplainTurn(turn) ? (
          turn.status === 'loading' && <KhalisAiExplainProgress />
        ) : isFindTurn(turn) ? (
          turn.status === 'loading' && <KhalisAiExplainProgress label="Searching Gurbani…" />
        ) : (
          <KhalisAiThinking steps={turn.thinking} running={turn.status === 'loading'} />
        )}
        {/* Crisis support arrives before the answer and stays with the turn;
            it goes first so it is read before anything else. */}
        {turn.supportResources && <KhalisAiSupportNotice support={turn.supportResources} />}
        {turn.status === 'loading' ? null : turn.status === 'rate_limited' ? (
          <KhalisAiRateLimitNotice quota={turn.quota} />
        ) : turn.explanation ? (
          // A `/explain <shabadId>` turn — the explanation's summary with a
          // link to the full article, rather than a grounded answer: no answer
          // card and no related shabads. `selectedShabadId` is the shabad
          // explained (runExplain sets it), which the article route needs.
          <ShabadExplainPreview
            shabadId={turn.selectedShabadId ?? ''}
            explanation={turn.explanation}
          />
        ) : turn.foundShabads?.length ? (
          <FindResults turn={turn} found={turn.foundShabads} busy={busy} />
        ) : isTerminalEmpty ? (
          <KhalisAiEmptyTurn turn={turn} />
        ) : (
          <>
            <AIAnswerCard turn={turn} />
            {/* Under the answer: a way deeper into its Shabad on the left, and
                the thumbs on the right. */}
            <div className="khalis-ai-chat__answer-tools">
              <AITurnExplain turn={turn} busy={busy} />
              <KhalisAiFeedback turn={turn} />
            </div>
            <AITurnRelated turn={turn} />
          </>
        )}
      </div>
    </div>
  );
};
