'use client';

import React from 'react';
import { PrimaryButton, Icon, useMediaQuery } from '@khalisfoundation/sikhi-ui';

import { useAppSelector } from '@/features/store/hooks';
import { useShabadContext } from '@/hooks/use-shabad-context';
import { useExplainableShabad } from '@/hooks/use-explainable-shabad';
import { clickEvent, ACTIONS } from '@/util/analytics';

/**
 * A suggested-command chip above the Khalis AI composer. Pressing it posts
 * `/explain <shabadId>` into the chat as the user's message, answered by the
 * explain endpoint. The message shows the shabad's highlighted (or first)
 * verse in place of the id.
 *
 * Only the shabad id is sent; the backend looks the shabad up itself.
 *
 * Offered only in the sidebar — the desktop split layout, where the Shabad sits
 * beside the chat. The full-width takeover and the mobile overlay both cover
 * the shabad, so "this Shabad" would refer to nothing on screen; there the
 * shabad's own actions menu offers "Explain this Shabad" instead.
 *
 * Hidden either way when there's no single shabad to explain (see
 * useExplainableShabad).
 */
export const ExplainShabadChip: React.FC = () => {
  const { explainShabad } = useShabadContext();
  const shabad = useExplainableShabad();

  const isSplit =
    useAppSelector((state) => state.search?.khalisAiLayout ?? 'full') === 'split';
  // The breakpoint below which there is no split layout — the same one the
  // answer card's expand control uses.
  const isSmallScreen = useMediaQuery('(max-width: 1024px)');

  if (isSmallScreen || !isSplit || !shabad) return null;
  const { shabadId, verse } = shabad;

  return (
    <div className="khalis-ai-chat__commands">
      <PrimaryButton
        variant="outline"
        size="sm"
        shape="circle"
        type="button"
        className="khalis-ai-chat__command"
        leftIcon={<Icon name="sparkles" className="sui-icon--sm" />}
        onClick={() => {
          clickEvent({ action: ACTIONS.EXPLAIN_SHABAD_CLICKED, label: `chat-command:${shabadId}` });
          explainShabad(shabadId, verse);
        }}
      >
        Explain this Shabad
      </PrimaryButton>
    </div>
  );
};

export default ExplainShabadChip;
