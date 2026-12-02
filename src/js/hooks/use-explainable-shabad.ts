import { useCallback, useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { usePathname } from 'next/navigation';

import { setSearchPanelOpen } from '@/features/actions';
import {
  setKhalisAiLayout,
  setRailSidePanel,
  setSearchTabIndex,
} from '@/features/search/searchSlice';
import {
  explainableShabad,
  isSundarGutkaPath,
  type ExplainableShabad,
} from '@/util/shabad/explainable-shabad';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { useShabadContext } from './use-shabad-context';

/** The shabad open on the page that "Explain this Shabad" applies to, or null
 *  when there is no single shabad to explain (see explainableShabad). */
export function useExplainableShabad(): ExplainableShabad | null {
  const { shabadData } = useShabadContext();
  const isSundarGutka = isSundarGutkaPath(usePathname());
  return useMemo(
    () => explainableShabad(shabadData, { isSundarGutka }),
    [shabadData, isSundarGutka],
  );
}

/**
 * Explains the shabad open on the page from outside the chat (the shabad
 * actions menu): opens the Khalis AI panel — beside the shabad on desktop, as
 * the overlay on mobile — and posts the explain turn into it. Null when there
 * is no single shabad to explain.
 */
export function useExplainOpenShabad(): (() => void) | null {
  const dispatch = useDispatch();
  const { explainShabad } = useShabadContext();
  const shabad = useExplainableShabad();

  const explain = useCallback(() => {
    if (!shabad) return;
    clickEvent({ action: ACTIONS.EXPLAIN_SHABAD_CLICKED, label: `shabad-actions:${shabad.shabadId}` });
    dispatch(setRailSidePanel(null));
    // The split layout keeps the shabad being explained on screen beside the
    // chat (the full-width chat would cover it). Mobile has no split layout;
    // the panel is an overlay there whatever this is set to.
    dispatch(setKhalisAiLayout('split'));
    dispatch(setSearchTabIndex(1));
    dispatch(setSearchPanelOpen(true));
    explainShabad(shabad.shabadId, shabad.verse);
  }, [dispatch, explainShabad, shabad]);

  return shabad ? explain : null;
}
