'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { UnicodeText } from '@khalisfoundation/sikhi-ui';

import type { DeepDiveRelatedShabad } from '@/util/deep-dive-api';
import {
  loadShabadReading,
  type ShabadReadingLine,
} from '@/util/deep-dive-reading';
import { toShabadURL } from '@/util';
import { clickEvent, ACTIONS } from '@/util/analytics';
import {
  RELATION_LABELS,
  RelationMark,
  SkeletonLines,
  relationReason,
} from './card-parts';

// Corner arrows: the Shabad on its own page.
const FullScreenIcon: React.FC = () => (
  <svg
    viewBox="0 0 20 20"
    width="16"
    height="16"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 3h5v5M17 3l-6 6M8 17H3v-5M3 17l6-6" />
  </svg>
);

const CloseIcon: React.FC = () => (
  <svg
    viewBox="0 0 20 20"
    width="16"
    height="16"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
  >
    <path d="m5 5 10 10M15 5 5 15" />
  </svg>
);

type ReadingState =
  | { status: 'loading' }
  | { status: 'ready'; lines: ShabadReadingLine[] }
  | { status: 'error' };

interface ShabadReaderProps {
  shabad: DeepDiveRelatedShabad;
  banidbId: number;
  /** The selection the graph was made from — for the analytics label. */
  selection: string;
  onClose: () => void;
  /** The "Explore from here" pill: the same one the card carries. */
  dive: React.ReactNode;
}

/**
 * A related card expanded to the whole Shabad, centred over the graph so
 * the reader is still in the graph: every line with its Gurmukhi and Prof
 * Sahib Singh's translation, the matched line marked, and a way out to the
 * Shabad's own page. Closes on Escape, the backdrop, or the ×.
 */
export const ShabadReader: React.FC<ShabadReaderProps> = ({
  shabad,
  banidbId,
  selection,
  onClose,
  dive,
}) => {
  const [state, setState] = useState<ReadingState>({ status: 'loading' });
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = `deep-dive-reader-${banidbId}`;

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    loadShabadReading(banidbId)
      .then((lines) => {
        if (!cancelled) setState({ status: 'ready', lines });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [banidbId]);

  // Focus lands on the close button and goes back where it was afterwards;
  // Escape closes.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, [onClose]);

  const openPage = () =>
    clickEvent({
      action: ACTIONS.DEEP_DIVE_RELATED_SHABAD_CLICKED,
      label: `verses:${selection}:shabad:${banidbId}:page`,
    });
  const shabadPage = toShabadURL({
    shabad: { shabadId: banidbId, verseId: shabad.matchedVerse.verseId },
  });
  const reason = relationReason(shabad);

  return (
    <div
      className="deep-dive-graph__reader-backdrop"
      onClick={onClose}
      data-testid="deep-dive-reader-backdrop"
    >
      <article
        className={`deep-dive-graph__card deep-dive-graph__card--${shabad.relation} deep-dive-graph__reader`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="deep-dive-graph__reader-header">
          <p className="deep-dive-graph__card-eyebrow">
            <span
              className={`deep-dive-graph__relation deep-dive-graph__relation--${shabad.relation}`}
              title={reason || undefined}
            >
              <RelationMark relation={shabad.relation} />
              {RELATION_LABELS[shabad.relation]}
            </span>
          </p>
          <h2 id={titleId} className="deep-dive-graph__reader-title">
            Full Shabad
          </h2>
          <div className="deep-dive-graph__reader-tools">
            <Link
              className="deep-dive-graph__tool"
              href={shabadPage}
              onClick={openPage}
              aria-label="Open on the Shabad page"
              title="Open on the Shabad page"
            >
              <FullScreenIcon />
            </Link>
            <button
              ref={closeRef}
              type="button"
              className="deep-dive-graph__tool"
              onClick={onClose}
              aria-label="Close"
              title="Close"
            >
              <CloseIcon />
            </button>
          </div>
        </header>

        {state.status === 'loading' && (
          <div
            className="deep-dive-graph__reader-lines"
            role="status"
            aria-label="Loading the Shabad"
          >
            <SkeletonLines
              widths={['70%', '92%', '48%', '88%', '64%', '90%']}
            />
          </div>
        )}

        {state.status === 'error' && (
          <p className="deep-dive-graph__translation">
            The Shabad couldn&apos;t be loaded here.{' '}
            <Link href={shabadPage} onClick={openPage}>
              Open it on the Shabad page
            </Link>
            .
          </p>
        )}

        {state.status === 'ready' && (
          <ol
            className="deep-dive-graph__reader-lines"
            aria-label="Every line of the Shabad"
          >
            {state.lines.map((line) => {
              const matched = line.verseId === shabad.matchedVerse.verseId;
              return (
                <li
                  key={line.verseId}
                  className={`deep-dive-graph__verse${matched ? ' deep-dive-graph__verse--matched' : ''}`}
                  aria-current={matched ? 'true' : undefined}
                >
                  {line.gurmukhi && (
                    <p className="deep-dive-graph__gurmukhi" lang="pa">
                      <UnicodeText>{line.gurmukhi}</UnicodeText>
                    </p>
                  )}
                  {line.text && (
                    <p className="deep-dive-graph__translation">{line.text}</p>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        <div className="deep-dive-graph__actions">
          {dive}
          <Link
            className="deep-dive-graph__open"
            href={shabadPage}
            onClick={openPage}
          >
            Open Shabad page
          </Link>
        </div>
      </article>
    </div>
  );
};
