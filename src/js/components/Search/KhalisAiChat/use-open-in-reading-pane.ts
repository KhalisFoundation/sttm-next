// Opening a shabad from the Khalis AI chat in the reading pane.

import { useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { ROUTES } from '@/routes';
import { setSearchPanelOpen } from '@/features/actions';
import { SEARCH_TYPES } from '@/constants';
import { getShabadId } from '@/util';
import { useShabadContext } from '@/hooks';

/**
 * Scroll the reading pane to the verse the AI answer is grounded in, after a
 * layout change has revealed it (the split view, or closing the panel on a
 * small screen). Baani scrolls to its own highlight, but only when the
 * highlight itself changes — becoming visible isn't a change, so nothing fires
 * without this. Lands the verse in the middle of the viewport rather than under
 * the header, so the lines around it read as context.
 */
function scrollToHighlightedVerse(): void {
  // Two frames: the first commits and paints the layout change — until then the
  // reading pane is display:none (desktop) or covered (small), and the verse
  // has no measurable position.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const verse = document.querySelector('.sui-gurbani-active-verse');
      if (!verse) return;
      const { top, height } = verse.getBoundingClientRect();
      // Centre it: a verse taller than the viewport still starts at the top.
      const offset = Math.max(0, (window.innerHeight - height) / 2);
      window.scrollTo({
        top: Math.max(0, window.scrollY + top - offset),
        behavior: 'smooth',
      });
    });
  });
}

/**
 * Opens a shabad in the reading pane, its verse highlighted. The URL gets `id`,
 * the verse as `highlight` and `type=ask`: BaaniPageLayout resets the panel on
 * every URL change and keeps it open only for an ask URL, so without `type`
 * the chat would close under the reader (a shabad page opened from the rail
 * carries none). On the shabad page the URL is amended in place, keeping the
 * chat params; from any other page it navigates there.
 *
 * `closePanel` is for small screens, where the panel covers the reading pane:
 * it closes the panel to reveal the shabad, then scrolls to the verse.
 */
export function useOpenInReadingPane() {
  const dispatch = useDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { shabadData } = useShabadContext();
  const isPanelOpen = useSelector((state: { isSearchPanelOpen: boolean }) => state.isSearchPanelOpen);
  // When the URL changes the close has to wait for the change to land: the
  // layout's effect re-opens the panel on the ask URL, and runs after this
  // component's effects, so the close is queued behind that flush.
  const closePanelOnParamsRef = useRef<string | null>(null);
  useEffect(() => {
    const pending = closePanelOnParamsRef.current;
    if (pending === null) return;
    closePanelOnParamsRef.current = null;
    if (pending !== searchParams.toString()) return;
    queueMicrotask(() => dispatch(setSearchPanelOpen(false)));
  }, [searchParams, dispatch]);
  // The shabad to scroll to once the panel is closed and the pane has loaded
  // it, in whichever order those land. Baani scrolls to its own highlight, but
  // behind the open panel the page is scroll-locked, and closing it restores
  // the old offset — so the scroll is done here, after the close.
  const scrollOnCloseRef = useRef<string | null>(null);
  useEffect(() => {
    const target = scrollOnCloseRef.current;
    if (target === null || isPanelOpen) return;
    if (!shabadData?.info || String(getShabadId(shabadData.info)) !== target) return;
    scrollOnCloseRef.current = null;
    scrollToHighlightedVerse();
  }, [isPanelOpen, shabadData]);

  return (
    shabadId: string | null,
    verseId: string | null,
    { closePanel = false }: { closePanel?: boolean } = {},
  ) => {
    if (!shabadId) {
      if (closePanel) dispatch(setSearchPanelOpen(false));
      scrollToHighlightedVerse();
      return;
    }
    const onShabadPage = pathname === ROUTES.SHABAD;
    const params = new URLSearchParams(onShabadPage ? searchParams.toString() : '');
    params.set('type', String(SEARCH_TYPES.ASK_A_QUESTION));
    params.set('id', shabadId);
    if (verseId) params.set('highlight', verseId);
    else params.delete('highlight');
    const next = params.toString();
    const sameShabad = onShabadPage && searchParams.get('id') === shabadId;
    scrollOnCloseRef.current = closePanel ? shabadId : null;
    if (next !== searchParams.toString()) {
      if (closePanel) closePanelOnParamsRef.current = next;
      const url = `${ROUTES.SHABAD}?${next}`;
      if (onShabadPage) router.replace(url, { scroll: false });
      else router.push(url);
    } else if (closePanel) {
      dispatch(setSearchPanelOpen(false));
    }
    // With the panel staying open (the split layout), the same shabad doesn't
    // remount, so nothing else scrolls it; a different one Baani scrolls itself.
    if (sameShabad && !closePanel) scrollToHighlightedVerse();
  };
}
