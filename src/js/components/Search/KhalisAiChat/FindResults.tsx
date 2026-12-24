import React from 'react';
import { useDispatch } from 'react-redux';
import { useMediaQuery, PrimaryButton, Icon } from '@khalisfoundation/sikhi-ui';
import { setKhalisAiLayout } from '@/features/search/searchSlice';
import { useShabadContext } from '@/hooks';
import {
  type ConversationTurn,
  explainCommand,
} from '@/hooks/use-khalis-ai-turn';
import type { FoundShabad } from '@/util/find-api';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { AIShabadCard } from './AIShabadCard';
import { useOpenInReadingPane } from './use-open-in-reading-pane';

/**
 * The answer to a `/find <description>` turn: the Shabads the description
 * matched, best first, each opening in the reading pane, with a way to explain
 * it. Rendered from BaniDB by id, so nothing here is written by the model.
 */
export const FindResults: React.FC<{ turn: ConversationTurn; found: FoundShabad[]; busy: boolean }> = ({
  turn,
  found,
  busy,
}) => {
  const { askFollowUp, answerInstead } = useShabadContext();
  const dispatch = useDispatch();
  const openShabad = useOpenInReadingPane();
  // Small screens: the chat covers the reading pane, so it closes to reveal
  // the shabad. Desktop: the full-width chat hides the reading pane, so it
  // moves to the split layout (both as the answer card's expand control does).
  const isSmallScreen = useMediaQuery('(max-width: 1024px)');
  const open = ({ shabadId, verseId }: FoundShabad, rank: number) => {
    clickEvent({ action: ACTIONS.FIND_RESULT_CLICKED, label: `shabad:${shabadId}:rank:${rank}` });
    if (!isSmallScreen) dispatch(setKhalisAiLayout('split'));
    openShabad(shabadId, verseId, { closePanel: isSmallScreen });
  };
  const explain = (shabadId: string) => (
    <div className="khalis-ai-chat__explain">
      <PrimaryButton
        variant="outline"
        size="sm"
        shape="circle"
        type="button"
        className="khalis-ai-chat__command"
        leftIcon={<Icon name="sparkles" className="sui-icon--sm" />}
        onClick={() => {
          clickEvent({ action: ACTIONS.FIND_RESULT_EXPLAIN_CLICKED, label: `shabad:${shabadId}` });
          askFollowUp(explainCommand(shabadId));
        }}
      >
        Explain this Shabad
      </PrimaryButton>
    </div>
  );
  return (
    <>
      {/* A question about the Shabad ("what raag is … in") is answered here,
          so the note that it was taken as a search doesn't apply. */}
      {turn.routedToFind && !turn.findAnswer && (
        // The message read as a search, not a question: say so, and let the
        // reader have it answered instead.
        <div className="khalis-ai-chat__routed-find">
          <p>Khalis AI took this as a search for a Shabad, so it found matching Shabads instead of writing an answer.</p>
          <PrimaryButton
            variant="outline"
            size="sm"
            shape="circle"
            type="button"
            disabled={busy}
            onClick={() => {
              clickEvent({ action: ACTIONS.FIND_ANSWER_INSTEAD_CLICKED, label: `turn:${turn.id}` });
              answerInstead(turn.id);
            }}
          >
            Write an answer instead
          </PrimaryButton>
        </div>
      )}
      {turn.findAnswer && <p className="khalis-ai-chat__find-answer">{turn.findAnswer}</p>}
      <p className="search-side-panel__other-answers">
        {/* After an answer the card is where to read the whole Shabad. */}
        {turn.findAnswer && found.length === 1
          ? 'Read the full Shabad:'
          : found.length === 1
            ? 'The Shabad that matches:'
            : 'Shabads that match, best first:'}
      </p>
      <div className="khalis-ai-chat__related">
        {found.map((result, index) => (
          <div key={result.shabadId} className="khalis-ai-chat__found">
            <AIShabadCard
              shabadId={result.shabadId}
              turnLocalId={turn.id}
              preferVerseId={result.verseId ?? undefined}
              onOpen={() => open(result, index + 1)}
              footer={busy ? null : explain(result.shabadId)}
            />
          </div>
        ))}
      </div>
    </>
  );
};
