'use client';

import React, { useEffect, useCallback, useRef } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useSelector, useDispatch } from 'react-redux';
import { usePathname, useSearchParams } from 'next/navigation';
import { Icon, PrimaryButton, SideNav, useIsMobile, cn, useEventListener } from '@khalisfoundation/sikhi-ui';
import SearchSidePanel from '@/components/Search/SearchSidePanel';
import { SundarGutkaSidePanel } from '@/pages/SundarGutka/SundarGutkaSidePanel';
import { BaniIndexSidePanel } from '@/pages/BaniIndex/BaniIndexSidePanel';
import { ShabadSettings } from '@/components/ShabadSettings';
import ShabadMeta from '@/components/ShabadMeta';
import ReviewTranslationsBanner from '@/components/ReviewTranslationsBanner';
import SettingsPanel from '@/components/SettingsPanel';
import { Present } from '@/components/Present';
import ProgressBar from '@/components/ProgressBar';
import AutoScrollControl from '@/components/AutoScrollControl';
import { ShabadProvider, useImmersiveReading } from '@/hooks';
import { setSearchPanelOpen, setMultiViewPanel } from '@/features/actions';
import { setSearchTabIndex, setRailSidePanel, setKhalisAiLayout, RailSidePanel, KhalisAiLayout } from '@/features/search/searchSlice';
import { SEARCH_TYPES } from '@/constants';
import { isShowAutoScrollRoute } from '@/util';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { BetaBadge } from '@/components/BetaBadge';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import GenericError from '@/components/GenericError';
import { TEXTS } from '@/constants';

// Side panels reachable from the shabad-page rail. Search / Khalis AI reuse the
// existing SearchSidePanel (its two tabs); Gutka / Index are their own panels.
type RailKey = 'search' | 'khalis-ai' | 'gutka' | 'index' | 'multi-view';

// Only surfaced in the rail once the Multi View has shabads/banis in it — an
// empty Multi View has nothing to open (appended to RAIL_ITEMS below).
const MULTI_VIEW_ITEM: { key: RailKey; label: string; icon: React.ReactNode } = {
  key: 'multi-view',
  label: 'Multi View',
  icon: <Icon name="list" size={24} />,
};

const RAIL_ITEMS: { key: RailKey; label: string; icon: React.ReactNode }[] = [
  { key: 'search', label: 'Search', icon: <Icon name="search" size={24} /> },
  {
    key: 'khalis-ai',
    label: 'Khalis AI',
    // The Beta marker is pinned to the icon's top-right corner (see
    // .shabad-rail__beta-icon) so the rail's width and the label's centring
    // stay as they are. Decorative: the item is still named "Khalis AI".
    icon: (
      <span className="shabad-rail__beta-icon">
        <Icon name="asterisk-waves" size={24} />
        <BetaBadge ariaHidden />
      </span>
    ),
  },
  { key: 'gutka', label: 'Gutka', icon: <Icon name="sundar-gutka" size={24} /> },
  { key: 'index', label: 'Index', icon: <Icon name="bani-index" size={24} /> },
];

interface BaaniPageLayoutProps {
  children: React.ReactNode;
  defaultQuery?: string;
  showMeta?: boolean;
}

const BaaniPageLayout: React.FC<BaaniPageLayoutProps> = ({
  children,
  defaultQuery = '',
  showMeta = true,
}) => {
  const dispatch = useDispatch();
  const pathname = usePathname();
  const isMobile = useIsMobile();
  const isSearchPanelOpen = useSelector((state: { isSearchPanelOpen: boolean }) => state.isSearchPanelOpen);
  const searchTabIndex = useAppSelector((state) => state.search?.searchTabIndex ?? 0);
  const railSidePanel = useAppSelector((state) => state.search?.railSidePanel ?? null) as RailSidePanel;
  const khalisAiLayout = useAppSelector((state) => state.search?.khalisAiLayout ?? 'full') as KhalisAiLayout;
  const autoScrollMode = useAppSelector((state) => state.autoScrollMode);
  const isShowAutoScroll = isShowAutoScrollRoute(pathname) && autoScrollMode;
  const immersiveReading = useAppSelector((state) => state.immersiveReading);
  const fullScreenMode = useAppSelector((state) => state.fullScreenMode);
  // Multi View: the rail icon only appears once shabads/banis have been added,
  // and marks itself active while the Multi View panel is open.
  const showMultiViewPanel = useSelector(
    (state: { showMultiViewPanel?: boolean }) => Boolean(state.showMultiViewPanel),
  );
  const hasMultiViewItems = useSelector(
    (state: { multipleShabads?: unknown[] }) => (state.multipleShabads?.length ?? 0) > 0,
  );
  const railItems = hasMultiViewItems ? [...RAIL_ITEMS, MULTI_VIEW_ITEM] : RAIL_ITEMS;

  // Khalis AI opens as a full-width reading surface: the panel takes the whole
  // row beside the rail and the shabad content is hidden behind it (desktop
  // only — on tablet/mobile the panel is already a full-screen overlay).
  // 'split' is the expanded reading layout — the chat returns to the left panel
  // and the shabad opens beside it, so this stops being a full-width takeover.
  const isKhalisAiFullWidth =
    isSearchPanelOpen && searchTabIndex === 1 && !isMobile && khalisAiLayout === 'full';

  // …and the page becomes exactly one viewport tall while it's open: the footer
  // and the floating actions go away, so the composer pinned to the panel's
  // bottom is always reachable without scrolling (styles live under
  // body.khalis-ai-fullscreen).
  useEffect(() => {
    document.body.classList.toggle('khalis-ai-fullscreen', isKhalisAiFullWidth);
    return () => document.body.classList.remove('khalis-ai-fullscreen');
  }, [isKhalisAiFullWidth]);

  // Hide-on-scroll reading mode: slides the chrome away on scroll-down and
  // back on scroll-up (no-op while the setting is off). Suspended while the
  // Search / Ask Khalis AI panel is open, so the shabad header — which carries
  // the back button that closes the panel — always stays visible and never
  // scrolls out of reach.
  useImmersiveReading(immersiveReading && !isSearchPanelOpen);

  // Side panels always start closed and reset to closed on every (re)visit — no
  // auto-open anywhere. Keyed on path + query so navigating between shabads
  // (which only changes the query) also resets them, and on fullscreen so
  // entering Present closes them too. Opening a panel stays until the next
  // navigation.
  const searchParams = useSearchParams();
  const searchKey = searchParams.toString();
  useEffect(() => {
    dispatch(setRailSidePanel(null));
    // Auto-open the Khalis AI panel when landing on an ask URL (type=ASK) — it
    // shows the AI answer + related shabads. Every other (re)visit resets closed.
    const isAiSearch =
      parseInt(searchParams.get('type') ?? '', 10) === SEARCH_TYPES.ASK_A_QUESTION;
    if (isAiSearch && !fullScreenMode) {
      dispatch(setSearchTabIndex(1));
      dispatch(setSearchPanelOpen(true));
    } else {
      dispatch(setSearchPanelOpen(false));
    }
  }, [pathname, searchKey, fullScreenMode, dispatch, searchParams]);

  // The search slice is persisted (see the redux-persist whitelist), so a
  // previous session's split view would otherwise come back on load. The chat
  // layout is view state, not a preference: every fresh page start opens the
  // full-width chat. Keyed on the path alone — the query string changes on
  // every follow-up question, and re-running there would knock the user out of
  // split view mid-conversation.
  useEffect(() => {
    dispatch(setKhalisAiLayout('full'));
  }, [pathname, dispatch]);

  // The desktop rail and its side panels (Search / Khalis AI / Gutka / Index)
  // are `position: sticky; height: 100dvh`, so their bottoms sit at the viewport
  // bottom — where the footer scrolls into view and would hide their lower
  // content. Publish how far the footer has entered the viewport as a CSS var
  // that each of their heights subtracts, so they stay fully visible above it.
  // rAF-throttled; no-op on mobile (rail/panels aren't sticky there).
  const railInsetRaf = useRef(0);
  const updateRailFooterInset = useCallback(() => {
    if (railInsetRaf.current) return;
    railInsetRaf.current = requestAnimationFrame(() => {
      railInsetRaf.current = 0;
      // The full-width Khalis AI chat hides the footer outright (see
      // body.khalis-ai-fullscreen), and a hidden element measures as a zero
      // rect at the viewport top — which would read as a full-height inset and
      // collapse the panel. Skip it: there is no footer to make room for.
      const footer = isKhalisAiFullWidth ? null : document.querySelector('.footer');
      const inset = !isMobile && footer
        ? Math.max(0, window.innerHeight - footer.getBoundingClientRect().top)
        : 0;
      document.documentElement.style.setProperty('--shabad-footer-inset', `${inset}px`);
      // The header is `position: relative` (scrolls away), so at the top of the
      // page it still occupies the first $header-height px of the viewport. The
      // sticky panels are height: 100dvh, so their bottoms would sit that far
      // below the viewport bottom — dragging the Khalis AI composer off-screen.
      // Publish how much header is still visible so their heights subtract it,
      // mirroring the footer inset above.
      const header = document.querySelector('.header');
      const headerInset = !isMobile && header
        ? Math.max(0, header.getBoundingClientRect().bottom)
        : 0;
      document.documentElement.style.setProperty('--shabad-header-inset', `${headerInset}px`);
    });
  }, [isMobile, isKhalisAiFullWidth]);

  useEventListener('scroll', updateRailFooterInset);
  useEventListener('resize', updateRailFooterInset);

  useEffect(() => {
    updateRailFooterInset();
    return () => {
      // Reset the handle, not just the pending frame: this cleanup also runs
      // whenever updateRailFooterInset is re-created (e.g. the Khalis AI panel
      // opening), and a leftover non-zero handle makes every later call
      // early-return — the insets would then stay unset for good, collapsing
      // the panels' height calc onto its fallback.
      if (railInsetRaf.current) {
        cancelAnimationFrame(railInsetRaf.current);
        railInsetRaf.current = 0;
      }
      document.documentElement.style.removeProperty('--shabad-footer-inset');
      document.documentElement.style.removeProperty('--shabad-header-inset');
    };
  }, [updateRailFooterInset]);

  // Which rail item is highlighted: a Gutka/Index panel wins, else the open
  // search panel maps to its active tab.
  const activeRailKey: RailKey | undefined =
    showMultiViewPanel
      ? 'multi-view'
      : railSidePanel === 'gutka'
        ? 'gutka'
        : railSidePanel === 'index'
          ? 'index'
          : isSearchPanelOpen
            ? searchTabIndex === 1 ? 'khalis-ai' : 'search'
            : undefined;

  const openRailPanel = (key: RailKey) => {
    switch (key) {
      case 'search':
        clickEvent({ action: ACTIONS.SIDE_PANEL_TAB_CHANGED, label: 'tab:search' });
        dispatch(setRailSidePanel(null));
        dispatch(setSearchTabIndex(0));
        dispatch(setSearchPanelOpen(true));
        break;
      case 'khalis-ai':
        clickEvent({ action: ACTIONS.SIDE_PANEL_TAB_CHANGED, label: 'tab:khalis-ai' });
        dispatch(setRailSidePanel(null));
        // Opening Khalis AI from the rail starts in the split reading layout —
        // the panel keeps the same width as Search, with the Shabad still on the
        // page beside it. Only the home-page ask flow (landing on a ?type=ASK
        // URL, see the effect above) opens the full-width chat.
        dispatch(setKhalisAiLayout('split'));
        dispatch(setSearchTabIndex(1));
        dispatch(setSearchPanelOpen(true));
        break;
      case 'gutka':
        dispatch(setSearchPanelOpen(false));
        dispatch(setRailSidePanel('gutka'));
        break;
      case 'index':
        dispatch(setSearchPanelOpen(false));
        dispatch(setRailSidePanel('index'));
        break;
    }
  };

  const handleRailSelect = (key: string) => {
    clickEvent({ action: ACTIONS.SHOW_RESULTS_CLICKED, label: `rail:${key}` });
    // Multi View is a separate global overlay (not a rail side panel): toggle it,
    // and close any open rail panel so the two don't stack.
    if (key === 'multi-view') {
      dispatch(setSearchPanelOpen(false));
      dispatch(setRailSidePanel(null));
      dispatch(setMultiViewPanel(!showMultiViewPanel));
      return;
    }
    // Clicking the active item closes the open panel.
    if (key === activeRailKey) {
      dispatch(setSearchPanelOpen(false));
      dispatch(setRailSidePanel(null));
      return;
    }
    openRailPanel(key as RailKey);
  };

  return (
    <ShabadProvider>
      <div
        className={cn(
          'shabad-page-layout',
          isKhalisAiFullWidth && 'shabad-page-layout--ai-full',
        )}
      >
        {!isMobile && (
          <SideNav
            className="shabad-rail"
            items={railItems}
            activeKey={activeRailKey}
            onSelect={handleRailSelect}
          />
        )}
        <ErrorBoundary name="search-panel" resetKey={pathname}>
          <SearchSidePanel defaultQuery={defaultQuery} />
        </ErrorBoundary>
        {/* Always mounted so they can slide open (width animation), matching
            the Search / Khalis-AI panel. The close button sits outside
            __clip (which owns the overflow: hidden that clips the fixed-
            width inner slab during the animation) so it can float past the
            panel's own right edge, same as Search / Ask Khalis AI's. */}
        <div
          className={cn(
            'rail-side-panel rail-side-panel--gutka',
            railSidePanel === 'gutka' && 'rail-side-panel--open',
          )}
        >
          <PrimaryButton
            className="rail-side-panel__close"
            variant="secondary"
            shape="circle"
            mode="icon"
            size="sm"
            aria-label="Close panel"
            onClick={() => dispatch(setRailSidePanel(null))}
          >
            <Icon name="panel-left-close" size={18} />
          </PrimaryButton>
          <div className="rail-side-panel__clip">
            <div className="rail-side-panel__inner">
              <ErrorBoundary name="gutka-panel">
                <SundarGutkaSidePanel tabbed />
              </ErrorBoundary>
            </div>
          </div>
        </div>
        <div
          className={cn(
            'rail-side-panel rail-side-panel--index',
            railSidePanel === 'index' && 'rail-side-panel--open',
          )}
        >
          <PrimaryButton
            className="rail-side-panel__close"
            variant="secondary"
            shape="circle"
            mode="icon"
            size="sm"
            aria-label="Close panel"
            onClick={() => dispatch(setRailSidePanel(null))}
          >
            <Icon name="panel-left-close" size={18} />
          </PrimaryButton>
          <div className="rail-side-panel__clip">
            <div className="rail-side-panel__inner">
              <ErrorBoundary name="index-panel">
                <BaniIndexSidePanel />
              </ErrorBoundary>
            </div>
          </div>
        </div>
        <div className="shabad-page-content">
          <ErrorBoundary name="shabad-settings">
            <ShabadSettings />
          </ErrorBoundary>
          <ErrorBoundary name="shabad-meta" resetKey={pathname}>
            {showMeta && <ShabadMeta />}
          </ErrorBoundary>
          <ErrorBoundary name="review-banner">
            <ReviewTranslationsBanner />
          </ErrorBoundary>
          <div className="shabad-content-viewer">
            {/* The reading pane fails on its own: the rail, panels and chat
                stay usable, and Try again mounts it afresh. */}
            <ErrorBoundary
              name="reading-pane"
              resetKey={pathname}
              fallback={(retry) => (
                <GenericError
                  title={TEXTS.GENERIC_ERROR}
                  description={TEXTS.GENERIC_ERROR_DESCRIPTION}
                  actions={
                    <PrimaryButton variant="outline" size="sm" shape="circle" onClick={retry}>
                      Try again
                    </PrimaryButton>
                  }
                />
              )}
            >
              {children}
            </ErrorBoundary>
          </div>
        </div>
        {isShowAutoScroll && (
          <div className="auto-scroll-control-host--floating">
            <AutoScrollControl />
          </div>
        )}
        {fullScreenMode && <Present />}
        <SettingsPanel />
        <ProgressBar />
      </div>
    </ShabadProvider>
  );
};

export default BaaniPageLayout;
