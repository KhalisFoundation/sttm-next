'use client';

import React, { useEffect, useState } from 'react';
import { PrimaryButton, cn } from '@khalisfoundation/sikhi-ui';

import { useShabadContext } from '@/hooks';
import type { ConversationTurn } from '@/hooks/use-khalis-ai-turn';
import {
  FEEDBACK_COMMENT_MAX_LENGTH,
  KhalisAiFeedbackRateLimitError,
  type FeedbackRating,
  type FeedbackReason,
} from '@/util/khalis-ai-api';
import { clickEvent, ACTIONS } from '@/util/analytics';

// The design system has no thumbs pair, so they are drawn here (as the deep
// dive graph draws its zoom icons). One glyph for both: the button's
// `--down` modifier turns it over (see _search-side-panel.scss).
const ThumbIcon: React.FC = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M7 10v12" />
    <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
  </svg>
);

const REASONS: { value: FeedbackReason; label: string }[] = [
  { value: 'wrong_shabad', label: 'Wrong Shabad' },
  { value: 'hallucination', label: 'Made something up' },
  { value: 'not_helpful', label: 'Not helpful' },
  { value: 'other', label: 'Something else' },
];

interface KhalisAiFeedbackProps {
  turn: ConversationTurn;
}

/**
 * Thumbs up / down under an answer, sent to the backend's feedback endpoint
 * against the answer's audit trace. A vote goes at once, so it is kept even
 * if the reader stops there; a thumbs down then asks what went wrong — a
 * reason and an optional note — sent as a second submission on the same
 * trace. The vote already sent shows filled, and stays across reloads with
 * the turn. Absent for a turn with no trace to address (no answer, an older
 * backend, an explain turn).
 */
export const KhalisAiFeedback: React.FC<KhalisAiFeedbackProps> = ({ turn }) => {
  const { rateTurn } = useShabadContext();
  const rating = turn.feedback?.rating ?? null;
  const [pending, setPending] = useState<FeedbackRating | 'details' | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The "what went wrong" form: open after a fresh thumbs down, until sent
  // or dismissed. A down-vote restored from storage does not reopen it.
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState<FeedbackReason | null>(null);
  const [comment, setComment] = useState('');
  const [thanked, setThanked] = useState(false);

  // A regenerated answer starts over.
  useEffect(() => {
    setAsking(false);
    setThanked(false);
    setReason(null);
    setComment('');
    setError(null);
  }, [turn.auditTraceId]);

  if (!turn.auditTraceId) return null;

  const failed = (err: unknown) => {
    setError(
      err instanceof KhalisAiFeedbackRateLimitError
        ? 'Too much feedback at once — try again in a minute.'
        : 'Your feedback could not be sent. Try again.',
    );
  };

  const vote = async (next: FeedbackRating) => {
    if (pending || next === rating) return;
    setError(null);
    setPending(next);
    clickEvent({ action: ACTIONS.ASK_ANSWER_RATED, label: `${next}:${turn.selectedShabadId ?? ''}` });
    try {
      await rateTurn(turn.id, { rating: next });
      setThanked(next === 'up');
      setAsking(next === 'down');
    } catch (err) {
      failed(err);
    } finally {
      setPending(null);
    }
  };

  const sendDetails = async () => {
    if (pending || !reason) return;
    setError(null);
    setPending('details');
    clickEvent({ action: ACTIONS.ASK_ANSWER_RATED, label: `down:${reason}` });
    try {
      await rateTurn(turn.id, { rating: 'down', reason, comment: comment.trim() || undefined });
      setAsking(false);
      setThanked(true);
    } catch (err) {
      failed(err);
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="khalis-ai-feedback">
      <div className="khalis-ai-feedback__votes" role="group" aria-label="Was this answer helpful?">
        {thanked && !asking && <span className="khalis-ai-feedback__thanks">Thanks for the feedback</span>}
        {(['up', 'down'] as const).map((direction) => (
          <button
            key={direction}
            type="button"
            className={cn(
              'khalis-ai-feedback__vote',
              `khalis-ai-feedback__vote--${direction}`,
              rating === direction && 'khalis-ai-feedback__vote--chosen',
            )}
            aria-label={direction === 'up' ? 'Helpful' : 'Not helpful'}
            title={direction === 'up' ? 'Helpful' : 'Not helpful'}
            aria-pressed={rating === direction}
            disabled={pending !== null}
            onClick={() => vote(direction)}
          >
            <ThumbIcon />
          </button>
        ))}
      </div>

      {asking && (
        <form
          className="khalis-ai-feedback__details"
          onSubmit={(event) => {
            event.preventDefault();
            void sendDetails();
          }}
        >
          <p className="khalis-ai-feedback__prompt">What went wrong?</p>
          <div className="khalis-ai-feedback__reasons" role="radiogroup" aria-label="What went wrong?">
            {REASONS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={reason === option.value}
                className={cn(
                  'khalis-ai-feedback__reason',
                  reason === option.value && 'khalis-ai-feedback__reason--chosen',
                )}
                onClick={() => setReason(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <textarea
            className="khalis-ai-feedback__comment"
            aria-label="Tell us more (optional)"
            placeholder="Tell us more (optional)"
            rows={2}
            maxLength={FEEDBACK_COMMENT_MAX_LENGTH}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
          <div className="khalis-ai-feedback__actions">
            <PrimaryButton type="submit" size="sm" disabled={!reason || pending !== null}>
              Send
            </PrimaryButton>
            <PrimaryButton
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending !== null}
              onClick={() => setAsking(false)}
            >
              Skip
            </PrimaryButton>
          </div>
        </form>
      )}

      {error && (
        <p className="khalis-ai-feedback__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
