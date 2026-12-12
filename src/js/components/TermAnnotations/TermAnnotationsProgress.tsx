import React, { useState } from 'react';
import { Tooltip } from '@khalisfoundation/sikhi-ui';

import type { AnnotationPhase } from '@/util/annotate-api';

// A small spinner with a label at the right of the shabad's meta row while
// its phrase underlines load. Hovering or tapping it says more.

interface ProgressText {
  label: string;
  detail: string;
}

const FINDING: ProgressText = {
  label: 'Looking for phrases…',
  detail: 'Finding the words and phrases in the English that need explaining.',
};

const PROGRESS_TEXT: Partial<Record<AnnotationPhase, ProgressText>> = {
  listing: FINDING,
  identifying: FINDING,
  explaining: {
    label: 'Loading explanations…',
    detail: 'Writing explanations for the underlined phrases. Click one to read it once it is ready.',
  },
};

export function isTermAnnotationsLoading(phase: AnnotationPhase | null | undefined): phase is AnnotationPhase {
  return !!phase && !!PROGRESS_TEXT[phase];
}

export function TermAnnotationsProgress({ phase }: { phase: AnnotationPhase | null }) {
  const [open, setOpen] = useState(false);
  const text = phase ? PROGRESS_TEXT[phase] : undefined;
  if (!text) return null;
  return (
    <Tooltip
      className="term-annotations-progress"
      content={<span className="term-annotations-progress__detail">{text.detail}</span>}
      trigger="hover"
      position="bottom-end"
      open={open}
      onOpenChange={setOpen}
      showClose={false}
      maxWidth={260}
      offset={6}
    >
      <button
        type="button"
        className="term-annotations-progress__button"
        aria-label={text.label}
        onClick={() => setOpen(true)}
      >
        <span className="term-annotations-progress__ring" aria-hidden="true" />
        <span className="term-annotations-progress__label" role="status">
          {text.label}
        </span>
      </button>
    </Tooltip>
  );
}
