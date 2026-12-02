import React from 'react';

import type { SourceTooltip } from '@/hooks/use-translation-source-tooltip';

/**
 * The full name of a translation's source, floated just above its writer label
 * while the pointer rests on it (see useTranslationSourceTooltip). Fixed to
 * the viewport at the coordinates the hook worked out; the stylesheet centres
 * it on the point and lifts it clear of the text.
 */
export const TranslationSourceTooltip: React.FC<{ tooltip: SourceTooltip | null }> = ({
  tooltip,
}) => {
  if (!tooltip) return null;
  return (
    <div
      className="translation-source-tooltip"
      role="tooltip"
      style={{ left: tooltip.x, top: tooltip.y }}
    >
      {tooltip.name}
    </div>
  );
};
