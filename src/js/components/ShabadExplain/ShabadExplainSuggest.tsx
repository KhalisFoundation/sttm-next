'use client';

import React, { useEffect, useState } from 'react';
import { PrimaryButton, Skeleton } from '@khalisfoundation/sikhi-ui';

import { clickEvent, ACTIONS } from '@/util/analytics';
import {
  fetchExplainSuggestion,
  submitExplainSuggestion,
  type ShabadExplanation,
} from '@/util/explain-api';
import { ShabadExplainEditor } from './ShabadExplainEditor';

// By content, so an edit typed and then undone doesn't count.
const sameExplanation = (a: ShabadExplanation, b: ShabadExplanation) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

// What the form opened with: blank, or the reader's earlier suggestion.
interface Opening {
  draft: ShabadExplanation;
  note: string;
  source: string;
}

/**
 * The reader's earlier, not yet reviewed suggestion for this shabad:
 * - `current`: made on the explanation now shown, so it opens as they left it.
 * - `outdated`: made on an explanation since regenerated. Its edits were to
 *   text no longer shown, so only the note and source carry over.
 */
type Earlier = 'none' | 'current' | 'outdated';

interface ShabadExplainSuggestProps {
  shabadId: number;
  explanation: ShabadExplanation;
  /** Leave without sending. */
  onCancel: () => void;
  /** The suggestion was accepted by the backend. */
  onSubmitted: () => void;
}

/**
 * "Suggest improvements" on the /explain/<shabadId> page: the explanation,
 * editable, on the left; on the right, why it should change and on what
 * authority, and the button that sends it. Side by side on a wide screen,
 * stacked (content first) on a narrow one.
 *
 * Only the note is required — a reader may point out a problem without
 * rewriting the text themselves.
 *
 * A reader who already sent one for this shabad, not yet reviewed, finds it
 * filled in; sending again replaces it.
 */
export const ShabadExplainSuggest: React.FC<ShabadExplainSuggestProps> = ({
  shabadId,
  explanation,
  onCancel,
  onSubmitted,
}) => {
  const [opening, setOpening] = useState<Opening>({ draft: explanation, note: '', source: '' });
  const [draft, setDraft] = useState(explanation);
  const [note, setNote] = useState('');
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(true);
  const [earlier, setEarlier] = useState<Earlier>('none');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchExplainSuggestion(shabadId, controller.signal)
      .then((saved) => {
        if (!saved || controller.signal.aborted) return;
        const current = sameExplanation(saved.original, explanation);
        const opened = {
          draft: current ? saved.suggested : explanation,
          note: saved.note,
          source: saved.source,
        };
        setOpening(opened);
        setDraft(opened.draft);
        setNote(opened.note);
        setSource(opened.source);
        setEarlier(current ? 'current' : 'outdated');
      })
      // Not finding the earlier one shouldn't stop the reader sending afresh.
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [shabadId, explanation]);

  const edited = !sameExplanation(draft, explanation);
  // Against what the form opened with, so reopening an earlier suggestion and
  // leaving it untouched cancels without asking.
  const dirty =
    !sameExplanation(draft, opening.draft) ||
    note.trim() !== opening.note.trim() ||
    source.trim() !== opening.source.trim();

  const cancel = () => {
    if (dirty && !window.confirm('Discard your suggestion?')) return;
    onCancel();
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending || !note.trim()) return;
    setError(null);
    setSending(true);
    try {
      await submitExplainSuggestion(shabadId, {
        original: explanation,
        suggested: draft,
        note,
        source,
      });
      clickEvent({
        action: ACTIONS.EXPLAIN_SUGGESTION_SUBMITTED,
        label: `shabad:${shabadId}${edited ? ':edited' : ''}`,
      });
      onSubmitted();
    } catch (err) {
      setError(
        `Your suggestion couldn't be sent. Try again.${
          err instanceof Error && err.message ? ` (${err.message})` : ''
        }`,
      );
    } finally {
      setSending(false);
    }
  };

  // Briefly, while looking for an earlier suggestion — so it doesn't land on
  // top of something the reader has started typing.
  if (loading) {
    return (
      <div className="explain-suggest" aria-busy="true">
        <div className="explain-suggest__content">
          <Skeleton count={6} width="100%" />
        </div>
      </div>
    );
  }

  return (
    <div className="explain-suggest">
      <div className="explain-suggest__content">
        <p className="explain-suggest__hint">
          Edit the explanation below where it should read differently. The Gurbani lines stay
          as they are.
        </p>
        <ShabadExplainEditor original={explanation} explanation={draft} onChange={setDraft} />
      </div>

      <form className="explain-suggest__form" onSubmit={submit} aria-label="Your suggestion">
        <h2 className="explain-suggest__form-title">Your suggestion</h2>

        {earlier !== 'none' && (
          <p className="explain-suggest__hint explain-suggest__hint--earlier">
            {earlier === 'current'
              ? 'This is the suggestion you sent earlier. Change it and submit again to update it.'
              : 'You sent a suggestion earlier, but the explanation has changed since, so only your note and source are kept. Submitting again replaces it.'}
          </p>
        )}

        <label className="explain-suggest__label" htmlFor="explain-suggest-note">
          What did this explanation miss, or get wrong?
        </label>
        <textarea
          id="explain-suggest-note"
          className="explain-suggest__input explain-suggest__input--note"
          rows={6}
          required
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />

        <label className="explain-suggest__label" htmlFor="explain-suggest-source">
          Reference source <span className="explain-suggest__optional">(optional)</span>
        </label>
        <input
          id="explain-suggest-source"
          className="explain-suggest__input"
          type="text"
          placeholder="A teeka, book or link"
          value={source}
          onChange={(event) => setSource(event.target.value)}
        />

        {error && (
          <p className="explain-suggest__error" role="alert">
            {error}
          </p>
        )}

        <div className="explain-suggest__actions">
          <PrimaryButton
            type="submit"
            size="sm"
            shape="circle"
            disabled={sending || !note.trim()}
          >
            {sending ? 'Submitting…' : 'Submit'}
          </PrimaryButton>
          <PrimaryButton
            type="button"
            variant="ghost"
            size="sm"
            shape="circle"
            disabled={sending}
            onClick={cancel}
          >
            Cancel
          </PrimaryButton>
        </div>
      </form>
    </div>
  );
};
