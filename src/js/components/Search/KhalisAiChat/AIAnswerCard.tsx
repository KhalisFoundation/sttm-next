import React, { useEffect, useRef } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useDispatch } from 'react-redux';
import { UnicodeText, useMediaQuery, PrimaryButton, Icon, cn } from '@khalisfoundation/sikhi-ui';
import { setKhalisAiLayout } from '@/features/search/searchSlice';
import {
  type ConversationTurn,
} from '@/hooks/use-khalis-ai-turn';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { inlineMarkdown } from '@/util/inline-markdown';
import { useAIShabadFull, type ShabadLine } from './use-ai-shabad';
import { useOpenInReadingPane } from './use-open-in-reading-pane';

// How many lines the small-screen shabad block previews around the answer verse.
const SHABAD_PREVIEW_LINES = 5;

/**
 * A short run of lines centred on the answer verse — what the small-screen
 * layout shows in place of the scrollable full shabad. Falls back to the top of
 * the shabad when the answer verse isn't among the lines.
 */
function previewLines(lines: ShabadLine[], groundedVerseId: string | null): ShabadLine[] {
  if (lines.length <= SHABAD_PREVIEW_LINES) return lines;
  const index = groundedVerseId
    ? lines.findIndex((line) => line.verseId === groundedVerseId)
    : -1;
  if (index < 0) return lines.slice(0, SHABAD_PREVIEW_LINES);
  const half = Math.floor(SHABAD_PREVIEW_LINES / 2);
  const start = Math.min(Math.max(0, index - half), lines.length - SHABAD_PREVIEW_LINES);
  return lines.slice(start, start + SHABAD_PREVIEW_LINES);
}

/**
 * "According to Guru Amardas Ji's shabad on Ang 113:" — the attribution that
 * opens the answer, degrading gracefully when the writer or Ang is unknown.
 */
function groundingHeading(writer: string, ang: string): string {
  const whose = writer ? `${writer}'s shabad` : 'the shabad';
  return `According to ${whose}${ang ? ` on Ang ${ang}` : ''}:`;
}

/**
 * The AI answer card: the grounded attribution + answer text on one side, the
 * full shabad it was grounded in on the other, with the answer verse
 * highlighted in place.
 */
export const AIAnswerCard: React.FC<{ turn: ConversationTurn }> = ({ turn }) => {
  // Every verse the backend highlighted is marked in the card's Shabad; the
  // first one anchors the scroll, the Ang heading, the small-screen preview,
  // and the full-screen reading pane's single highlight.
  // `?? []` guards turns persisted before this field existed (loadStoredTurns
  // only normalizes `thinking`), which would otherwise crash the card on render.
  const groundedVerseIds = new Set((turn.groundedVerseIds ?? []).map(String));
  const groundedVerseId = turn.groundedVerseId != null ? String(turn.groundedVerseId) : null;
  const isGrounded = (verseId: string) => groundedVerseIds.has(verseId);
  const shabad = useAIShabadFull(turn.answer ? turn.selectedShabadId : null, groundedVerseId);
  // Bring the answer verse into view once the shabad lands — it is often well
  // down a long shabad, and the column only shows ~420px of it. Scrolled by
  // offset rather than scrollIntoView, which would also scroll the conversation
  // (and the page) to reach it.
  const shabadRef = useRef<HTMLDivElement | null>(null);
  const groundedRef = useRef<HTMLParagraphElement | null>(null);
  // The expand control swaps the chat between the full-width takeover and the
  // split layout (chat on the left, the Shabad open on the right).
  const dispatch = useDispatch();
  const isFullWidth =
    useAppSelector((state) => state.search?.khalisAiLayout ?? 'full') === 'full';
  // Below the desktop breakpoint there is no room to put the shabad beside the
  // answer, and no split layout to expand into: the shabad gets its own block
  // previewing a few lines, and its control closes the panel to reveal the
  // whole shabad on the page underneath.
  const isSmallScreen = useMediaQuery('(max-width: 1024px)');
  // Every expand control opens THIS turn's shabad in the reading pane — not
  // whatever the pane happens to show (the newest turn's, or the page the
  // panel was opened on).
  const openShabad = useOpenInReadingPane();
  const openInReadingPane = ({ closePanel = false } = {}) =>
    openShabad(turn.selectedShabadId, groundedVerseId, { closePanel });
  useEffect(() => {
    const column = shabadRef.current;
    const line = groundedRef.current;
    if (!column || !line) return;
    column.scrollTop = Math.max(
      0,
      line.offsetTop - column.clientHeight / 2 + line.offsetHeight / 2,
    );
  }, [shabad, groundedVerseId, isFullWidth, isSmallScreen]);
  if (!turn.answer && !turn.message) return null;
  const lines = shabad?.lines ?? [];
  return (
    <>
      {/* Small screens: the shabad rides in a block of its own above the
        answer, previewing a few lines around the answer verse. Its control
        closes the chat, leaving the whole shabad on the page behind it. */}
      {turn.answer && isSmallScreen && lines.length > 0 && (
        <div className="ai-answer-card ai-answer-card--shabad">
          <PrimaryButton
            className="ai-answer-card__expand"
            variant="ghost"
            mode="icon"
            size="sm"
            aria-label="Open the full Shabad"
            title="Open the full Shabad"
            onClick={() => {
              clickEvent({ action: ACTIONS.SIDE_PANEL_CLOSED, label: 'khalis-ai:open-shabad' });
              openInReadingPane({ closePanel: true });
            }}
          >
            <Icon name="maximize" />
          </PrimaryButton>
          <div className="ai-answer-card__preview">
            {previewLines(lines, groundedVerseId).map((line) => (
              <p
                key={line.verseId}
                className={cn(
                  'ai-answer-card__line',
                  isGrounded(line.verseId) && 'ai-answer-card__line--grounded',
                )}
              >
                <UnicodeText>{line.unicode}</UnicodeText>
              </p>
            ))}
          </div>
        </div>
      )}
      <div className="ai-answer-card">
        {/* Opens this turn's Shabad in the reading pane beside the chat — from
          the full-width chat that also switches to the split layout. Small
          screens carry theirs on the shabad block above instead. */}
        {turn.answer && !isSmallScreen && (
          <PrimaryButton
            className="ai-answer-card__expand"
            variant="ghost"
            mode="icon"
            size="sm"
            aria-label="Open this Shabad beside the chat"
            title="Open this Shabad beside the chat"
            onClick={() => {
              clickEvent({
                action: ACTIONS.SIDE_PANEL_TAB_CHANGED,
                label: isFullWidth ? 'khalis-ai-layout:split' : `khalis-ai:open-shabad:${turn.selectedShabadId}`,
              });
              if (isFullWidth) dispatch(setKhalisAiLayout('split'));
              openInReadingPane();
            }}
          >
            <Icon name="maximize" />
          </PrimaryButton>
        )}
        <div className="ai-answer-card__body">
          {/* The grounded shabad, first so it reads before the answer drawn
            from it: beside the answer in the full-width chat, stacked above
            it in the split layout's narrow panel (the reading pane beside the
            chat shows the whole Shabad, but the highlighted verses should
            still sit with the answer). Small screens carry their own
            preview block above the card instead. */}
          {turn.answer && !isSmallScreen && lines.length > 0 && (
            <div className="ai-answer-card__shabad" ref={shabadRef}>
              {lines.map((line) => (
                <p
                  key={line.verseId}
                  ref={line.verseId === groundedVerseId ? groundedRef : undefined}
                  className={cn(
                    'ai-answer-card__line',
                    isGrounded(line.verseId) && 'ai-answer-card__line--grounded',
                  )}
                >
                  <UnicodeText>{line.unicode}</UnicodeText>
                </p>
              ))}
            </div>
          )}
          <div className="ai-answer-card__text">
            {turn.answer && shabad && (
              <p className="ai-answer-card__heading">
                {groundingHeading(shabad.writer, shabad.ang)}
              </p>
            )}
            {/* The answer is model-written, so it can carry inline emphasis;
              `turn.message` is our own copy and passes through unchanged. */}
            <p className="ai-answer-card__answer">
              {turn.answer ? inlineMarkdown(turn.answer) : turn.message}
            </p>
          </div>
        </div>
      </div>
    </>
  );
};
