import React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { NavBar, Icon } from '@khalisfoundation/sikhi-ui';

import { useGetUser } from '@/hooks';
import { IUser } from '@/types/user';
import { ROUTES } from '@/routes';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { loginWithSso } from '@/util/auth';

export const MobileNavBar: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useGetUser<IUser>();

  const isHome = pathname === ROUTES.HOME;

  return (
    <NavBar className="mobile-navbar">
      <NavBar.Item
        icon={<Icon name="search" />}
        isActive={isHome || pathname.startsWith(ROUTES.SEARCH)}
        aria-label="Search"
        onClick={() => { clickEvent({ action: ACTIONS.MOBILE_NAV_CLICKED, label: 'search' }); router.push(ROUTES.HOME); }}
      />
      <NavBar.Item
        icon={<Icon name="sundar-gutka" />}
        isActive={pathname.startsWith(ROUTES.SUNDAR_GUTKA)}
        aria-label="Sundar Gutka"
        onClick={() => { clickEvent({ action: ACTIONS.MOBILE_NAV_CLICKED, label: 'sundar_gutka' }); router.push(ROUTES.SUNDAR_GUTKA); }}
      />
      <NavBar.Item
        icon={<Icon name="bell" />}
        aria-label="Notifications"
      />
      <NavBar.Item
        icon={<Icon name="cog" />}
        aria-label="Settings"
      />
      <NavBar.Item
        icon={<Icon name="user" />}
        isActive={pathname.startsWith('/user')}
        aria-label="Profile"
        onClick={() => {
          clickEvent({ action: ACTIONS.MOBILE_NAV_CLICKED, label: user ? 'profile' : 'login' });
          if (user) {
            window.location.href = ROUTES.FAVOURITES;
          } else {
            void loginWithSso(window.location.origin);
          }
        }}
      />
    </NavBar>
  );
};
