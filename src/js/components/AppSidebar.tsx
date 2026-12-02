import React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import { Sidebar, Icon, DoodleLogo, PrimaryButton, useKeyboardShortcut, type IconName } from '@khalisfoundation/sikhi-ui';
import { setSidebarOpen } from '@/features/actions';
import { useGetUser } from '@/hooks';
import { IUser } from '@/types/user';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { ROUTES } from '@/routes';
import DonateButton from './DonateButton';
import { openFreshworksWidget } from '@/util/freshworks';
import { logout } from '@/util/auth';
import { OldDesignLink } from './OldDesignLink';
import { UserSettingsDialog } from './Modals/UserSettingsDialog';

interface NavRoute {
  icon: IconName;
  label: string;
  to?: string;
  action?: 'login' | 'logout' | 'settings';
  divider?: boolean;
  auth?: 'loggedIn' | 'loggedOut';
}

const navRoutes: NavRoute[] = [
  { icon: 'search', label: 'Search', to: ROUTES.HOME },
  { icon: 'random', label: 'Random Shabad', to: ROUTES.RANDOM },
  { icon: 'hukamnama', label: 'Hukamnama', to: ROUTES.HUKAMNAMA, divider: true },
  { icon: 'sundar-gutka', label: 'Sundar Gutka', to: ROUTES.SUNDAR_GUTKA },
  { icon: 'bani-index', label: 'Bani Index', to: ROUTES.BANI_INDEX },
  { icon: 'rehat-maryada', label: 'Rehat Maryada', to: ROUTES.REHAT_MARYADA, divider: true },
  { icon: 'sangat-sync', label: 'Sangat Sync', to: ROUTES.SYNC },
  { icon: 'bani-controller', label: 'Bani Controller', to: ROUTES.CONTROLLER, divider: true },
  { icon: 'pothi', label: 'My Pothi', to: ROUTES.MY_POTHI },
  { icon: 'star', label: 'My Favorites', to: ROUTES.FAVOURITES, auth: 'loggedIn' },
  { icon: 'cog', label: 'Settings', action: 'settings', auth: 'loggedIn', divider: true },
  { icon: 'power', label: 'Login', action: 'login', auth: 'loggedOut', divider: true },
  { icon: 'power', label: 'Logout', action: 'logout', auth: 'loggedIn', divider: true },
  { icon: 'sundar-gutka', label: 'Help', to: ROUTES.HELP },
];

export const AppSidebar = () => {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useDispatch();
  const isSidebarOpen = useSelector((state: { isSidebarOpen: boolean }) => state.isSidebarOpen);
  const { user } = useGetUser<IUser>();
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  React.useEffect(() => {
    if (isSidebarOpen) {
      clickEvent({ action: ACTIONS.SIDEBAR_CLOSED, label: `page:${pathname},close_method:navigation` });
    }
    dispatch(setSidebarOpen(false));
  }, [pathname]);

  const handleClose = (method: string = 'overlay') => {
    clickEvent({ action: ACTIONS.SIDEBAR_CLOSED, label: `page:${pathname},close_method:${method}` });
    dispatch(setSidebarOpen(false));
  };

  useKeyboardShortcut('escape', () => handleClose('escape'), { enabled: isSidebarOpen });

  const handleNavClick = (to: string) => {
    router.push(to);
  };

  const handleLogin = () => {
    clickEvent({ action: ACTIONS.SIDEBAR_LOGIN, label: `page:${pathname}` });
    window.location.href = `${process.env.SP_API}/login/sso?redirect_url=${encodeURIComponent(window.location.origin)}`;
  };

  // Settings opens the same user settings dialog as the header's avatar menu.
  // Close the menu first so the dialog isn't stacked over it.
  const handleSettings = () => {
    dispatch(setSidebarOpen(false));
    setSettingsOpen(true);
  };

  const handleLogout = () => {
    clickEvent({ action: ACTIONS.SIDEBAR_LOGOUT, label: `page:${pathname}` });
    logout();
  };

  return (
    <>
      <Sidebar
      isOpen={isSidebarOpen}
      onClose={handleClose}
      header={<DoodleLogo height={84} width={204} />}
      footer={
        <div className="sidebar-footer">
          <div className="sidebar-footer__actions">
            <DonateButton />
            <PrimaryButton
              className="sidebar-footer__help-button"
              size="sm"
              shape="circle"
              onClick={() => { clickEvent({ action: ACTIONS.SIDEBAR_NEED_HELP, label: 'sidebar' }); openFreshworksWidget(); }}
            >
              <Icon name="question-circle" className="sui-icon--base" />
              Need Help?
            </PrimaryButton>
          </div>
          {/* Mirrors the desktop footer's "Go back to old version" link, which
              isn't reachable on mobile (the footer is below the fold there). */}
          <OldDesignLink className="sidebar-footer__old-version" source="sidebar" />
        </div>
      }
    >
      {navRoutes
        .filter((route) => {
          if (route.auth === 'loggedIn') return !!user;
          if (route.auth === 'loggedOut') return !user;
          return true;
        })
        .map((route) => (
          <React.Fragment key={route.to || route.action}>
            <Sidebar.Item
              icon={<Icon name={route.icon} className="sui-icon--sm" />}
              label={route.label}
              isActive={route.to ? pathname === route.to : false}
              onClick={() => {
                const itemId = route.to || route.action || route.label;
                clickEvent({ action: ACTIONS.SIDEBAR_ITEM_CLICKED, label: `page:${pathname},item_id:${itemId},is_logged_in:${!!user}` });
                if (route.action === 'login') handleLogin();
                else if (route.action === 'logout') handleLogout();
                else if (route.action === 'settings') handleSettings();
                else if (route.to) handleNavClick(route.to);
              }}
            />
            {route.divider && <Sidebar.Divider />}
          </React.Fragment>
        ))}
      </Sidebar>
      <UserSettingsDialog isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
};

export default AppSidebar;
