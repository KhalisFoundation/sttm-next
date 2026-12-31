'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { PrimaryButton, Icon } from '@khalisfoundation/sikhi-ui';

import { ROUTES } from '@/routes';
import type { ShabadExplanation } from '@/util/explain-api';
import { inlineMarkdown, markdownParagraphs } from '@/util/inline-markdown';
import { clickEvent, ACTIONS } from '@/util/analytics';

/** The article page for a shabad's explanation. */
export const explainArticleUrl = (shabadId: number | string) => `${ROUTES.EXPLAIN}/${shabadId}`;

/**
 * The answer to a `/explain <shabadId>` turn in the Khalis AI chat: the
 * opening paragraph of the teaching, with a "Continue reading" that opens the
 * full explanation as an article at /explain/<shabadId>. The passage-by-passage
 * walkthrough is long-form reading and doesn't fit a chat bubble — the article
 * page (see ShabadExplain) has the room, a table of contents, and a way back
 * to the shabad.
 *
 * Purely presentational — the turn owns the request and caches the response
 * (see useKhalisAiConversation's `explain`), which is what the article reads.
 */
export const ShabadExplainPreview: React.FC<{
  shabadId: number | string;
  explanation: ShabadExplanation;
}> = ({ shabadId, explanation }) => {
  const router = useRouter();
  // The teaching opens with the shabad's central problem, which is the
  // summary the bubble wants. The schema always carries it, but a garbled
  // response could leave it blank — fall back to the one-line thought so the
  // bubble isn't just a button.
  const summary = markdownParagraphs(explanation.teaching ?? '')[0] || explanation.one_thought;

  return (
    <div className="shabad-explain-preview">
      {summary && <p className="shabad-explain-preview__summary">{inlineMarkdown(summary)}</p>}
      <PrimaryButton
        variant="outline"
        size="sm"
        shape="circle"
        type="button"
        className="shabad-explain-preview__continue"
        rightIcon={<Icon name="arrow-right" className="sui-icon--sm" />}
        onClick={() => {
          clickEvent({ action: ACTIONS.EXPLAIN_CONTINUE_READING_CLICKED, label: `shabad:${shabadId}` });
          router.push(explainArticleUrl(shabadId));
        }}
      >
        Continue reading
      </PrimaryButton>
    </div>
  );
};
