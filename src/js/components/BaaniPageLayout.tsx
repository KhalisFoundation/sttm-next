'use client';

import React, { useEffect, useCallback, useRef } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useSelector, useDispatch } from 'react-redux';
import { usePathname, useSearchParams } from 'next/navigation';
import { Icon, PrimaryButton, SideNav, useIsMobile, cn, useEventListener } from '@sikhi-ui/core';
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
import { setSearchPanelOpen } from '@/features/actions';
import { setSearchTabIndex, setRailSidePanel, RailSidePanel } from '@/features/search/searchSlice';
import { SEARCH_TYPES } from '@/constants';
import { isShowAutoScrollRoute } from '@/util';
import { clickEvent, trackEvent, ACTIONS } from '@/util/analytics';

// Side panels reachable from the shabad-page rail. Search / Khalis AI reuse the
// existing SearchSidePanel (its two tabs); Gutka / Index are their own panels.
type RailKey = 'search' | 'khalis-ai' | 'gutka' | 'index';

const RAIL_ITEMS: { key: RailKey; label: string; icon: React.ReactNode }[] = [
  { key: 'search', label: 'Search', icon: <Icon name="search" size={24} /> },
  { key: 'khalis-ai', label: 'Khalis AI', icon: <Icon name="asterisk-waves" size={24} /> },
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
  const autoScrollMode = useAppSelector((state) => state.autoScrollMode);
  const isShowAutoScroll = isShowAutoScrollRoute(pathname) && autoScrollMode;
  const immersiveReading = useAppSelector((state) => state.immersiveReading);
  const fullScreenMode = useAppSelector((state) => state.fullScreenMode);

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
      const footer = document.querySelector('.footer');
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
  }, [isMobile]);

  useEventListener('scroll', updateRailFooterInset);
  useEventListener('resize', updateRailFooterInset);

  useEffect(() => {
    updateRailFooterInset();
    return () => {
      if (railInsetRaf.current) cancelAnimationFrame(railInsetRaf.current);
      document.documentElement.style.removeProperty('--shabad-footer-inset');
      document.documentElement.style.removeProperty('--shabad-header-inset');
    };
  }, [updateRailFooterInset]);

  // Which rail item is highlighted: a Gutka/Index panel wins, else the open
  // search panel maps to its active tab.
  const activeRailKey: RailKey | undefined =
    railSidePanel === 'gutka'
      ? 'gutka'
      : railSidePanel === 'index'
        ? 'index'
        : isSearchPanelOpen
          ? searchTabIndex === 1 ? 'khalis-ai' : 'search'
          : undefined;

  const openRailPanel = (key: RailKey) => {
    switch (key) {
      case 'search':
        trackEvent(ACTIONS.SIDE_PANEL_TAB_CHANGED, { tab: 'search' });
        dispatch(setRailSidePanel(null));
        dispatch(setSearchTabIndex(0));
        dispatch(setSearchPanelOpen(true));
        break;
      case 'khalis-ai':
        trackEvent(ACTIONS.SIDE_PANEL_TAB_CHANGED, { tab: 'khalis-ai' });
        dispatch(setRailSidePanel(null));
        dispatch(setSearchTabIndex(1));
        dispatch(setSearchPanelOpen(true));
        break;
      case 'gutka':
        // Previously untracked — the Gutka/Index panels never emitted an open
        // event, unlike Search / Khalis AI.
        trackEvent(ACTIONS.SIDE_PANEL_TAB_CHANGED, { tab: 'gutka' });
        dispatch(setSearchPanelOpen(false));
        dispatch(setRailSidePanel('gutka'));
        break;
      case 'index':
        trackEvent(ACTIONS.SIDE_PANEL_TAB_CHANGED, { tab: 'index' });
        dispatch(setSearchPanelOpen(false));
        dispatch(setRailSidePanel('index'));
        break;
    }
  };

  const handleRailSelect = (key: string) => {
    clickEvent({ action: ACTIONS.SHOW_RESULTS_CLICKED, label: `rail:${key}` });
    // Clicking the active item closes the open panel.
    if (key === activeRailKey) {
      trackEvent(ACTIONS.SIDE_PANEL_CLOSED, { panel: activeRailKey });
      dispatch(setSearchPanelOpen(false));
      dispatch(setRailSidePanel(null));
      return;
    }
    openRailPanel(key as RailKey);
  };

  return (
    <ShabadProvider>
      <div className="shabad-page-layout">
        {!isMobile && (
          <SideNav
            className="shabad-rail"
            items={RAIL_ITEMS}
            activeKey={activeRailKey}
            onSelect={handleRailSelect}
          />
        )}
        <SearchSidePanel defaultQuery={defaultQuery} />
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
            onClick={() => {
              trackEvent(ACTIONS.SIDE_PANEL_CLOSED, { panel: 'gutka' });
              dispatch(setRailSidePanel(null));
            }}
          >
            <Icon name="panel-left-close" size={18} />
          </PrimaryButton>
          <div className="rail-side-panel__clip">
            <div className="rail-side-panel__inner">
              <SundarGutkaSidePanel tabbed />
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
            onClick={() => {
              trackEvent(ACTIONS.SIDE_PANEL_CLOSED, { panel: 'index' });
              dispatch(setRailSidePanel(null));
            }}
          >
            <Icon name="panel-left-close" size={18} />
          </PrimaryButton>
          <div className="rail-side-panel__clip">
            <div className="rail-side-panel__inner">
              <BaniIndexSidePanel />
            </div>
          </div>
        </div>
        <div className="shabad-page-content">
          <ShabadSettings />
          {showMeta && <ShabadMeta />}
          <ReviewTranslationsBanner />
          <div className="shabad-content-viewer">
            {children}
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
