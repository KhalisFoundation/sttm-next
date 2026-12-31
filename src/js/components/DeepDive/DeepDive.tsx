'use client';

import React from 'react';

import type { DeepDiveResult } from '@/util/deep-dive-api';
import type { GurmukhiByVerse } from '@/util/deep-dive-gurmukhi';
import type { SelectedLine } from '@/util/deep-dive-selection';
import { DeepDiveGraph } from './DeepDiveGraph';

const QueryList: React.FC<{ title: string; queries: string[] }> = ({
  title,
  queries,
}) =>
  queries.length > 0 ? (
    <div className="deep-dive__query-group">
      <h3 className="deep-dive__query-title">{title}</h3>
      <ul className="deep-dive__query-list">
        {queries.map((query) => (
          <li key={query} className="deep-dive__query">
            {query}
          </li>
        ))}
      </ul>
    </div>
  ) : null;

interface DeepDiveProps {
  /** The selection as requested. */
  verseIds: number[];
  /** The selected lines as far as they are known — the reader chose them, so
   *  they show from the start, ahead of the dive. */
  selectedLines: SelectedLine[];
  /** Null while the deep dive is generating: the graph shows empty cards. */
  result: DeepDiveResult | null;
  gurmukhi: GurmukhiByVerse;
}

/**
 * A deep dive: a note on how the list was ranked, the full-width graph of the
 * selected lines and the Shabads that reinforce or develop what they teach,
 * and the search keys folded away underneath.
 */
export const DeepDive: React.FC<DeepDiveProps> = ({
  verseIds,
  selectedLines,
  result,
  gurmukhi,
}) => {
  const related = result?.related ?? null;
  // The fallback is all-or-nothing: the reranker either judged the list or
  // the search order stands in for every Shabad on it.
  const unjudged =
    !!related &&
    related.length > 0 &&
    related[0].scoreBasis === 'normalized_rrf';
  const analysis = result?.analysis;
  const hasQueries =
    !!analysis &&
    (analysis.supportQueries.length > 0 || analysis.deepenQueries.length > 0);
  const several = verseIds.length > 1;

  let note: string;
  if (!related) {
    note = `Reading the ${several ? 'lines' : 'line'} and searching Gurbani for ${several ? 'their' : 'its'} teaching… this can take a few seconds.`;
  } else if (related.length === 0) {
    note = 'No other Shabad came close enough to this teaching.';
  } else if (unjudged) {
    // The fallback path: search found them but nothing judged how they
    // relate, so no word on reinforcing or taking further.
    note = 'The nearer a card, the closer its teaching. Drag to move around.';
  } else {
    note =
      'The nearer a card, the closer its teaching. Some reinforce the idea; some take it further. Drag to move around.';
  }

  return (
    <div className="deep-dive">
      <div className="deep-dive__column">
        <p className="deep-dive__note" role="status" aria-live="polite">
          {note}
        </p>
      </div>

      <DeepDiveGraph
        verseIds={verseIds}
        selectedLines={selectedLines}
        related={related}
        gurmukhi={gurmukhi}
      />

      {hasQueries && analysis && (
        <div className="deep-dive__column">
          <details className="deep-dive__queries">
            <summary className="deep-dive__queries-summary">
              How these were found
            </summary>
            <p className="deep-dive__note">
              The corpus was searched with these lines. They are search keys
              written by the model, not scripture.
            </p>
            <QueryList
              title="The same principle"
              queries={analysis.supportQueries}
            />
            <QueryList
              title="Taking it further"
              queries={analysis.deepenQueries}
            />
          </details>
        </div>
      )}
    </div>
  );
};
