'use client';

import React from 'react';
import Link from 'next/link';
import { useDispatch, useSelector } from 'react-redux';
import { LabeledButton, Icon, SttmMark, useTheme } from '@khalisfoundation/sikhi-ui';

import { setSidebarOpen, setSearchPanelOpen } from '@/features/actions';
import { setSearchTabIndex, setRailSidePanel } from '@/features/search/searchSlice';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { isDonationAppealOn } from '@/util/donation-appeal';
import { NotificationsDropdown } from './NotificationsDropdown';

// Dedicated header for shabad-viewer pages: the STTM mark (linking home) on
// the left; Search, Khalis AI and Menu labeled buttons on the right. While
// the year-end appeal is on, the notifications bell joins them.
export const ShabadHeader: React.FC = () => {
  const dispatch = useDispatch();
  const { resolvedThemeKey } = useTheme();
  const isDarkMode = resolvedThemeKey.includes('dark');

  const openPanelTab = (tabIndex: number, label: string) => {
    clickEvent({ action: ACTIONS.HEADER_SEARCH_PANEL_OPENED, label });
    dispatch(setRailSidePanel(null));
    dispatch(setSearchTabIndex(tabIndex));
    dispatch(setSearchPanelOpen(true));
  };

  // Hidden in fullscreen (Present) mode for a distraction-free reading area
  // (same redux signal the main Header and settings bottom bar hide on).
  const fullScreenMode = useSelector((state: { fullScreenMode: boolean }) => state.fullScreenMode);
  if (fullScreenMode) return null;

  return (
    <header className="shabad-header">
      <div className="shabad-header__left">
        <Link href="/" aria-label="Home" className="shabad-header__logo">
          <SttmMark theme={isDarkMode ? 'dark' : 'light'} width={36} height={36} className="sttm-mark-logo" />
        </Link>
      </div>

      <div className="shabad-header__right">
        {isDonationAppealOn() && <NotificationsDropdown labeled />}
        <LabeledButton
          title="Search"
          icon={<Icon name="search" className="sui-icon--sm" />}
          variant="frost"
          shape="circle"
          size="sm"
          onClick={() => openPanelTab(0, 'shabad_header_search')}
        />
        <LabeledButton
          title="Khalis AI"
          icon={<Icon name="message" className="sui-icon--sm" />}
          variant="frost"
          shape="circle"
          size="sm"
          onClick={() => openPanelTab(1, 'shabad_header_khalis_ai')}
        />
        <LabeledButton
          title="Menu"
          icon={<Icon name="hamburger" />}
          variant="cloudy"
          shape="circle"
          size="sm"
          onClick={() => {
            clickEvent({ action: ACTIONS.SIDEBAR_OPENED, label: 'shabad_header_menu' });
            dispatch(setSidebarOpen(true));
          }}
        />
      </div>
    </header>
  );
};

export default ShabadHeader;
