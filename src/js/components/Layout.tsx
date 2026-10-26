import type { GurbaniVerse } from '@/types/shabad';
import React from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useIsMobile, useMediaQuery } from '@khalisfoundation/sikhi-ui';
import { Header } from './Header';
import ShabadHeader from './ShabadHeader';
import ThemeBridge from './ThemeBridge';
import Footer from './Footer';
import Banner from './Banner/Banner';
import GenericError, { SachKaur, BalpreetSingh } from './GenericError';
import { ErrorBoundary } from './ErrorBoundary';
import { PrimaryButton } from '@khalisfoundation/sikhi-ui';
import { installGlobalErrorLogging, reportError } from '../util/report-error';
import { clearSavedData } from '../util/localstorage/clear-saved-data';
import { writeLocalStorage } from '../util/localstorage';
import {
  DEFAULT_PAGE_TITLE,
  LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN,
  TEXTS,
} from '../constants';
import { connect } from 'react-redux';
import throttle from 'lodash.throttle';
import {
  ONLINE_COLOR,
  OFFLINE_COLOR,
} from '../../../common/constants';
import { verifyOnline } from '../util/verify-online';
import {
  setOnlineMode,
  closeSettingsPanel,
  toggleDarkMode,
} from '../features/actions';
import { FloatingActions } from './FloatingActions';
import MultipleShabadsDisplay from './MultipleShabadsDisplay';

import {
  addVisraamClass,
  isShowFullscreenRoute,
  isShowAutoScrollRoute,
  isShowSettingsRoute,
  isFalsy,
} from '../util';
import { AddFavouriteShabadModal, AddToPothiModal } from './Modals';
// import { MobileNavBar } from './MobileNavBar';
import { ROUTES } from '@/routes';
import type { RootState } from '../features/store';

interface LayoutProps {
  title?: string;
  online?: boolean;
  children: React.ReactNode;
  darkMode: boolean;
  autoScrollMode: boolean;
  pathname: string;
  search?: string;
  defaultQuery?: string;
  isHome?: boolean;
  multipleShabads?: GurbaniVerse[];
  isModalOpen?: boolean;
  modalOpened?: string;
  setOnlineMode: (online: boolean) => void;
  toggleDarkMode: () => void;
  closeSettingsPanel?: () => void;
  router?: { push: (href: string) => void; replace: (href: string) => void };
  [key: string]: unknown;
}

interface LayoutState {
  error: Error | null;
  errorProps?: {
    title: string;
    description: string;
    image: typeof SachKaur | typeof BalpreetSingh;
  };
  showScrollToTop: boolean;
}

class Layout extends React.PureComponent<LayoutProps, LayoutState> {
  static defaultProps = {
    isHome: false,
    title: DEFAULT_PAGE_TITLE,
  };

  state: LayoutState = {
    error: null,
    showScrollToTop: false,
  };

  componentDidCatch(error: Error) {
    const newState: Partial<LayoutState> = {
      error,
      errorProps: {
        title: TEXTS.GENERIC_ERROR,
        description: TEXTS.GENERIC_ERROR_DESCRIPTION,
        image: BalpreetSingh,
      },
    };

    switch (error.message) {
      case TEXTS.TIMEOUT_ERROR: {
        newState.errorProps = {
          title: TEXTS.TIMEOUT_ERROR,
          description: TEXTS.TIMEOUT_ERROR_DESCRIPTION,
          image: BalpreetSingh,
        };
        break;
      }
    }

    this.setState(newState as LayoutState);
    reportError('page', error);
  }

  retry = () => this.setState({ error: null });

  clearSavedDataAndReload = () => {
    clearSavedData();
    window.location.reload();
  };

  render() {
    const {
      online,
      children,
      isHome = false,
      autoScrollMode,
      pathname = '/',
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- destructured to omit `search` from ...props
      search = '',
      ...props
    } = this.props;

    const isShowFullScreen = isShowFullscreenRoute(pathname);
    const isShowAutoScroll = isShowAutoScrollRoute(pathname) && autoScrollMode;
    const isShowSettings = isShowSettingsRoute(pathname);

    if (window !== undefined) {
      const $metaColor = document.querySelector('meta[name="theme-color"]');

      if ($metaColor) {
        $metaColor.setAttribute(
          'content',
          online ? ONLINE_COLOR : OFFLINE_COLOR
        );
      }
    }

    const isAddFavoriteShabadModalOpen =
      props.modalOpened === 'addFavoriteShabad';
    const isAddToPothiModalOpen = props.modalOpened === 'addToPothi';

    return online || pathname !== '/' ? (
      <div className="layout">
        {/* Off the home page the content already on screen stays; a bar says
            the connection is gone instead of a full offline screen. */}
        {!online && (
          <ErrorBoundary name="offline-banner">
            <Banner
              banner={{
                message: TEXTS.OFFLINE_BANNER,
                type: '2',
              }}
            />
          </ErrorBoundary>
        )}
        {/* Each piece of chrome has its own boundary: a throw in the header
            or a modal costs that piece, never the page. */}
        <ErrorBoundary name="banner">
          <Banner
            banner={{
              message:
                'Help Us Build the Future of SikhiToTheMax! Every donation doubled - dvnetwork.org/sikhitothemax',
              link: 'dvnetwork.org/sikhitothemax',
              label: 'Donate now',
              type: '3',
              disabled: true,
            }}
          />
        </ErrorBoundary>
        <ErrorBoundary name="modals" resetKey={props.modalOpened}>
          {isAddFavoriteShabadModalOpen && (
            <AddFavouriteShabadModal isModalOpen={isAddFavoriteShabadModalOpen} />
          )}
          {isAddToPothiModalOpen && (
            <AddToPothiModal isModalOpen={isAddToPothiModalOpen} />
          )}
        </ErrorBoundary>
        <div className="layout__main">
          {/* Syncs the library theme with the legacy darkMode flag + shortcut. */}
          <ErrorBoundary name="theme-bridge">
            <ThemeBridge />
          </ErrorBoundary>
          {/* Below-desktop shabad-viewer pages get a dedicated header (through
              1024px, where the desktop rail takes over); desktop and all other
              pages keep the global Header. */}
          <ErrorBoundary name="header" resetKey={pathname}>
            {isShowFullScreen && this.props.isBelowDesktop ? (
              <ShabadHeader />
            ) : (
              <Header
                isHome={isHome}
                defaultQuery={this.props.defaultQuery}
                {...props}
              />
            )}
          </ErrorBoundary>

          {this.state.error ? (
            <GenericError
              {...this.state.errorProps}
              actions={
                <>
                  <PrimaryButton variant="outline" size="sm" shape="circle" onClick={this.retry}>
                    Try again
                  </PrimaryButton>
                  <PrimaryButton variant="outline" size="sm" shape="circle" onClick={this.clearSavedDataAndReload}>
                    Clear saved data and reload
                  </PrimaryButton>
                </>
              }
            />
          ) : (
            children
          )}
        </div>
        <ErrorBoundary name="multiple-shabads">
          <MultipleShabadsDisplay />
        </ErrorBoundary>

        <ErrorBoundary name="floating-actions">
          <FloatingActions
            isShowAutoScroll={isShowAutoScroll}
            isShowFullScreen={isShowFullScreen}
            isShowScrollToTop={this.state.showScrollToTop}
            isShowSettings={isShowSettings}
          />
        </ErrorBoundary>

        {/* <MobileNavBar /> */}
        <ErrorBoundary name="footer">
          <Footer />
        </ErrorBoundary>
      </div>
    ) : (
      <>
        <ThemeBridge />
        <GenericError
          title={TEXTS.OFFLINE}
          description={TEXTS.OFFLINE_DESCRIPTION}
          image={SachKaur}
        />
        {/* <MobileNavBar /> */}
        <Footer />
      </>
    );
  }

  processAuth() {
    const { pathname, router } = this.props;
    // Read the raw query string, not the `search` prop: the SSO service appends
    // `?token=…` even when the redirect_url already had a query string, so the
    // URL comes back as `…&source=all?token=…`. Normalise that stray `?` to `&`
    // so every param — including the token — parses.
    const rawQuery = (
      typeof window !== 'undefined' ? window.location.search : this.props.search || ''
    )
      .replace(/^\?/, '')
      .replace(/\?/g, '&');
    const params = new URLSearchParams(rawQuery);
    const token = params.get('token');
    const logout = params.get('logout');
    // @TODO: use redux to control state of session user
    if (!isFalsy(token)) {
      writeLocalStorage(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN, token as string);
      // Stay on whatever page the SSO round-trip landed on — just drop the
      // one-time `token` param, keeping the rest of the query so the page has
      // its full context back. (The old behaviour force-pushed '/', which is
      // why login from anywhere but the home page appeared to "not work" — the
      // token was accepted, then the page was thrown away.)
      params.delete('token');
      const rest = params.toString();
      router?.replace(rest ? `${pathname}?${rest}` : pathname || '/');
    }
    // @TODO: use redux to remove user sesssion
    if (logout === 'success') {
      try {
        window.localStorage.removeItem(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN);
      } catch {
        // storage unavailable: nothing was saved
      }
      router?.push('/');
    }
    return;
  }

  componentDidMount() {
    if (
      this.props.pathname !== ROUTES.HUKAMNAMA &&
      this.props.pathname !== ROUTES.SHABAD &&
      this.props.pathname !== ROUTES.SEARCH
    ) {
      this.props.closeSettingsPanel?.();
    }
    installGlobalErrorLogging();
    this.processAuth();
    window.addEventListener('online', this.onOnline);
    window.addEventListener('offline', this.onOffline);
    window.addEventListener('scroll', this.onScroll, { passive: true });

    // We start optimistically online because navigator.onLine is unreliable
    // (esp. Chrome reporting false while connected). Only when the browser
    // claims offline do we confirm with a real request, and only drop to the
    // offline screen if that request actually fails — so a false negative never
    // flashes the offline screen.
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      verifyOnline().then((reachable) => this.props.setOnlineMode(reachable));
    }

    document.title = this.props.title ?? '';
    addVisraamClass();

  }

  componentWillUnmount() {
    window.removeEventListener('online', this.onOnline);
    window.removeEventListener('offline', this.onOffline);
    window.removeEventListener('scroll', this.onScroll);
  }

  onScroll = throttle(() => {
    this.setState(({ showScrollToTop }) => {
      let newValue = showScrollToTop;
      if (window.scrollY > window.innerHeight / 2) {
        newValue = true;
      } else {
        newValue = false;
      }

      return newValue === showScrollToTop
        ? null
        : { showScrollToTop: newValue };
    });
  }, 500);

  onOnline = () => this.props.setOnlineMode(true);

  // The `offline` event can also be a false positive — verify with a real
  // request before dropping into the offline screen.
  onOffline = () => {
    verifyOnline().then((reachable) => this.props.setOnlineMode(reachable));
  };

  // A broken page stays on the error screen until the reader navigates or
  // presses Try again. (Clearing on every update re-rendered the same broken
  // children, which threw again: an error/retry flicker that never settled.)
  componentDidUpdate(prevProps: LayoutProps) {
    if (this.state.error !== null && prevProps.pathname !== this.props.pathname) {
      this.setState({ error: null });
    }
  }

}

const ConnectedLayout = connect(
  ({
    online,
    darkMode,
    autoScrollMode,
    modalOpened,
  }: RootState) => ({
    online,
    darkMode,
    autoScrollMode,
    modalOpened,
  }),
  {
    toggleDarkMode,
    setOnlineMode,
    closeSettingsPanel,
  }
)(Layout);

interface LayoutWithRouterProps {
  [key: string]: unknown;
}

const LayoutWithRouter: React.FC<LayoutWithRouterProps> = (props) => {
  const router = useRouter();
  const pathname = usePathname();
  const isMobile = useIsMobile();
  // The desktop shabad-page rail (which opens the side panel) is hidden up to
  // 1024px (its `@include tablet` rule), so the shabad viewer needs its own
  // header with the Search / Khalis AI triggers for the whole ≤1024px range —
  // not just mobile (≤768px). We match the rail's exact `max-width: 1024px`
  // breakpoint (inclusive, so 1024px / iPad landscape is covered) rather than
  // useIsDesktop's `min-width: 1024px`, which would leave a 1px gap at 1024.
  const isBelowDesktop = useMediaQuery('(max-width: 1024px)');
  const searchParams = useSearchParams();
  const search = searchParams.toString() ? `?${searchParams.toString()}` : '';
  return <ConnectedLayout {...props} router={router} pathname={pathname} search={search} isMobile={isMobile} isBelowDesktop={isBelowDesktop} />;
};

export default LayoutWithRouter;
