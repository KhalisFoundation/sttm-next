import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSelector, useDispatch } from 'react-redux';
import { Icon, SideLabeledButton, PrimaryButton, DoodleLogo, SttmMark, useTheme, PopupMenu, useIsMobile } from '@khalisfoundation/sikhi-ui';

import { UserSettingsDialog, useProfile } from './Modals/UserSettingsDialog';
import { NotificationsDropdown } from './NotificationsDropdown';

import { setSidebarOpen, setSearchPanelOpen } from '@/features/actions';
import { setSearchTabIndex, setRailSidePanel } from '@/features/search/searchSlice';
import { ROUTES } from '@/routes';
import { isShowFullscreenRoute } from '@/util';
import TabbedSearch from './Search/TabbedSearch';
import { BaniControllerPlayer } from './BaniControllerPlayer';
import { SyncPlayer } from './SyncPlayer';
import { useGetUser } from '@/hooks';
import { IUser } from '@/types/user';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { logout } from '@/util/auth';
import { isDonationAppealOn } from '@/util/donation-appeal';

interface HeaderProps {
  isHome?: boolean;
  fullScreenMode?: boolean;
  defaultQuery?: string;
}

const HeaderActions: React.FC = () => {
  const { user } = useGetUser<IUser>();
  const { resolvedThemeKey, setTheme, themes } = useTheme();
  const isDarkMode = resolvedThemeKey.includes('dark');
  // Cycle through every theme registered in the design system (light, dark,
  // v2, saffron, ...) rather than a hardcoded two-way light/dark toggle.
  const themeKeys = themes.map((t) => t.key);
  const currentThemeIndex = themeKeys.indexOf(resolvedThemeKey);
  const nextThemeKey = themeKeys[(currentThemeIndex + 1) % themeKeys.length] ?? themeKeys[0];
  const nextTheme = themes.find((t) => t.key === nextThemeKey);
  const loginUrl = `${process.env.SP_API}/login/sso?redirect_url=${encodeURIComponent(window.location.origin)}`;
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Display name + avatar, shared with the settings dialog.
  const { data: profile } = useProfile(!!user);
  const displayName = profile?.name || '';
  const avatar = profile?.avatar || '';
  const profilePicture = avatar;

  // Avatar dropdown entries.
  const menuItems = [
    {
      key: 'my-pothi',
      label: 'My Pothi',
      icon: <Icon name="pothi" className="sui-icon--sm" />,
      onClick: () => {
        clickEvent({ action: ACTIONS.TOP_NAV_CLICKED, label: 'my_pothi' });
        window.location.href = ROUTES.MY_POTHI;
      },
    },
    {
      key: 'favourites',
      label: 'Favourites',
      icon: <Icon name="heart-solid" className="sui-icon--sm" />,
      onClick: () => {
        clickEvent({ action: ACTIONS.TOP_NAV_CLICKED, label: 'favourites' });
        window.location.href = ROUTES.FAVOURITES;
      },
    },
    {
      key: 'user-settings',
      label: 'User Settings',
      icon: <Icon name="config" className="sui-icon--sm" />,
      onClick: () => {
        clickEvent({ action: ACTIONS.TOP_NAV_CLICKED, label: 'user_settings' });
        setSettingsOpen(true);
      },
    },
    { key: 'divider', label: '', divider: true },
    {
      key: 'logout',
      label: 'Logout',
      icon: <Icon name="power" className="sui-icon--sm" />,
      danger: true,
      onClick: () => {
        clickEvent({ action: ACTIONS.TOP_NAV_CLICKED, label: 'logout' });
        logout();
      },
    },
  ];

  const darkModeButton = (
    <PrimaryButton
      variant="link"
      shape="circle"
      mode="icon"
      size="sm"
      className="header-darkmode-btn"
      aria-label={nextTheme ? `Switch to ${nextTheme.name}` : 'Switch theme'}
      onClick={() => {
        clickEvent({ action: ACTIONS.TOP_NAV_CLICKED, label: 'dark_mode_toggle' });
        setTheme(nextThemeKey);
      }}
    >
      <Icon name={isDarkMode ? 'sun' : 'moon'} className="sui-icon--sm" />
    </PrimaryButton>
  );

  if (user) {
    return (
      <>
        {darkModeButton}
        <NotificationsDropdown />
        <PopupMenu items={menuItems} placement="bottom-end">
          <PrimaryButton
            variant="link"
            shape="circle"
            mode={profilePicture ? "image" : "icon"}
            size='sm'
            className="header-profile-btn"
            {...(profilePicture ? { imageSrc: profilePicture, imageAlt: "Profile" } : {})}
            aria-label={displayName || `${user?.firstname} ${user?.lastname}`}
          >
            {!profilePicture && <Icon name="user" className="sui-icon--sm" />}
          </PrimaryButton>
        </PopupMenu>
        <UserSettingsDialog isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </>
    );
  }

  return (
    <>
      {darkModeButton}
      {/* Signed-out readers get the bell only while the year-end appeal is in it. */}
      {isDonationAppealOn() && <NotificationsDropdown />}
      <PrimaryButton
        variant="muted"
        aria-label="Sign In"
        shape='circle'
        size='sm'
        className="header-signin-btn"
        onClick={() => {
          clickEvent({ action: ACTIONS.TOP_NAV_CLICKED, label: 'sign_in' });
          window.location.href = loginUrl;
        }}
      >
        Sign In
      </PrimaryButton>
    </>
  );
};

export const Header: React.FC<HeaderProps> = ({ isHome = false, fullScreenMode = false, defaultQuery = '' }) => {
  const dispatch = useDispatch();
  const isMobile = useIsMobile();
  const isSidebarOpen = useSelector((state: { isSidebarOpen: boolean }) => state.isSidebarOpen);
  const isSearchPanelOpen = useSelector((state: { isSearchPanelOpen: boolean }) => state.isSearchPanelOpen);
  const pathname = usePathname();
  const { resolvedThemeKey } = useTheme();
  const isDarkMode = resolvedThemeKey.includes('dark');

  // Mobile replacement for the desktop shabad-page rail: open the side panel
  // straight to the Search or Ask Khalis AI tab.
  const openPanelTab = (tabIndex: number, label: string) => {
    clickEvent({ action: ACTIONS.HEADER_SEARCH_PANEL_OPENED, label });
    dispatch(setRailSidePanel(null));
    dispatch(setSearchTabIndex(tabIndex));
    dispatch(setSearchPanelOpen(true));
  };
  // Any page that renders a shabad/bani viewer (shabad, ang, hukamnama,
  // sundar-gutka bani reading) — header search routes clicks into the
  // side panel and exposes filters on these routes.
  const isShabadViewerPage = isShowFullscreenRoute(pathname);
  const isSearchPage = pathname.includes(ROUTES.SEARCH);
  const isControllerPage = pathname.includes(ROUTES.CONTROLLER);
  const isSyncPage = pathname.includes(ROUTES.SYNC);
  const controllerNamespace = useSelector(
    (state: { controller?: { namespaceString: string } }) => state.controller?.namespaceString || ''
  );
  const syncNamespace = useSelector(
    (state: { sync?: { namespaceString: string } }) => state.sync?.namespaceString || ''
  );
  const showControllerPlayer = isControllerPage && Boolean(controllerNamespace);
  const showSyncPlayer = isSyncPage && Boolean(syncNamespace);
  const showHeaderSearch = !isHome && !isSearchPage && !isControllerPage && !isSyncPage;

  const openSidebar = () => {
    clickEvent({ action: ACTIONS.SIDEBAR_OPENED, label: `page:${window.location.pathname}` });
    dispatch(setSidebarOpen(true));
  };
  if (fullScreenMode) {
    return null;
  }

  return (
    <div
      id="nav-bar"
      className={`header no-select ${isHome ? 'header-clean' : ''} ${showControllerPlayer || showSyncPlayer ? 'header--controller' : ''}`}
    >
      <Link href="/" aria-label="back to home" style={{
        opacity: isHome ? 0 : 1,
        pointerEvents: isHome ? 'none' : 'auto'
      }}>
        {/* Same mark ShabadHeader (the below-desktop shabad-viewer header)
            already uses in place of DoodleLogo — now consistent at desktop
            width too, and on every page other than home (not just shabad
            viewer pages). The home page's own logo lives elsewhere on the
            page, so DoodleLogo here is moot there either way (opacity: 0
            above), but keeping the condition on isHome rather than always-on
            avoids swapping logos under it while it's invisible. */}
        {!isHome ? (
          <SttmMark theme={isDarkMode ? 'dark' : 'light'} width={36} height={36} className="sttm-mark-logo" />
        ) : (
          <DoodleLogo height={48} width={150} />
        )}
      </Link>
      <div className="header-search">
        {showControllerPlayer ? (
          <BaniControllerPlayer namespaceString={controllerNamespace} />
        ) : showSyncPlayer ? (
          <SyncPlayer namespaceString={syncNamespace} />
        ) : (
          showHeaderSearch && !(isShabadViewerPage && isSearchPanelOpen) && (
            // The inline header search is self-contained — it searches and
            // navigates on its own, so it no longer opens the side panel.
            <TabbedSearch
              defaultQuery={defaultQuery}
              compact
              variant="inline"
              wrapperVariant="default"
              isShowFullResults={!isShabadViewerPage}
              // Filters show on shabad-viewer routes (in the inline popup);
              // hidden on other chrome surfaces where they'd be noise.
              hideFilters={!isShabadViewerPage}
            />
          )
        )}
      </div>
      <div className="header-section header-section--right">
        {isMobile && isShabadViewerPage && !isSearchPanelOpen && (
          <div className="header-shabad-panels">
            <PrimaryButton
              variant="plain"
              mode="icon"
              size="sm"
              aria-label="Search"
              onClick={() => openPanelTab(0, 'header_search')}
            >
              <Icon name="search" className="sui-icon--sm" />
            </PrimaryButton>
            <PrimaryButton
              variant="plain"
              mode="icon"
              size="sm"
              aria-label="Ask Khalis AI"
              onClick={() => openPanelTab(1, 'header_ask_khalis_ai')}
            >
              <Icon name="asterisk-waves" className="sui-icon--sm" />
            </PrimaryButton>
          </div>
        )}
        <HeaderActions />
        {!isSidebarOpen && (
          <SideLabeledButton
            className="header-menu-btn"
            label="Menu"
            size='sm'
            icon={<Icon name="hamburger" />}
            direction="left"
            variant='filled'
            onClick={openSidebar}
          />
        )}
        <PrimaryButton
          className='header-menu-btn-mobile'
          mode='icon'
          size='sm'
          shape='circle'
          onClick={openSidebar}
        >
          <Icon name="hamburger" />
        </PrimaryButton>
      </div>
    </div>
  );
};
