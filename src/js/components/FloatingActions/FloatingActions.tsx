import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { usePathname } from 'next/navigation';
import { PrimaryButton, Icon } from '@khalisfoundation/sikhi-ui';
import {
  setAutoScrolling,
  setFullScreenMode as setFullScreenModeAction,
  setPothiTocOpen,
} from '@/features/actions';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { useHiddenWhileReading } from '@/hooks/use-hidden-while-reading';
import { rememberPageReadingPlace } from '@/components/Present/reading-position';

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenRoot = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

const getNativeFullscreenElement = () => {
  if (typeof document === 'undefined') return null;

  const fullscreenDocument = document as FullscreenDocument;
  return document.fullscreenElement || fullscreenDocument.webkitFullscreenElement || null;
};

const canUseNativeFullscreen = () => {
  if (typeof document === 'undefined') return false;

  const root = document.documentElement as FullscreenRoot;
  const fullscreenDocument = document as FullscreenDocument;

  return Boolean(root.requestFullscreen || root.webkitRequestFullscreen)
    && Boolean(document.exitFullscreen || fullscreenDocument.webkitExitFullscreen);
};

const requestNativeFullscreen = async () => {
  const root = document.documentElement as FullscreenRoot;
  const requestFullscreen = root.requestFullscreen || root.webkitRequestFullscreen;

  if (requestFullscreen) {
    await requestFullscreen.call(root);
  }
};

const exitNativeFullscreen = async () => {
  const fullscreenDocument = document as FullscreenDocument;
  const exitFullscreen = document.exitFullscreen || fullscreenDocument.webkitExitFullscreen;

  if (exitFullscreen) {
    await exitFullscreen.call(document);
  }
};

interface Props {
  isShowAutoScroll?: boolean;
  isShowScrollToTop?: boolean;
  isShowFullScreen?: boolean;
  isShowSettings?: boolean;
}

export const FloatingActions: React.FC<Props> = ({
  isShowFullScreen,
  isShowScrollToTop,
}) => {
  const dispatch = useDispatch();
  const pathname = usePathname() ?? '';
  const isPothiTocOpen = useSelector(
    (state: { isPothiTocOpen?: boolean }) => state.isPothiTocOpen ?? false,
  );
  const fullScreenMode = useSelector(
    (state: { fullScreenMode?: boolean }) => state.fullScreenMode ?? false,
  );
  // Show the TOC toggle whenever the user is reading a specific Pothi —
  // either their own (`/mypothi/<id>`) or a shared one
  // (`/public/pothi/<ownerId>/<folderId>`). The drawer itself lives on
  // the reader page (MyPothiFolder / PublicPothiFolder) and reacts to
  // `isPothiTocOpen`.
  const isShowPothiToc =
    /^\/mypothi\/[^/]+/.test(pathname) ||
    /^\/public\/pothi\/[^/]+\/[^/]+/.test(pathname);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(
    () => Boolean(getNativeFullscreenElement()),
  );
  const isFullscreen = fullScreenMode || isNativeFullscreen;
  const [footerOffset, setFooterOffset] = useState(0);
  const isFooterVisibleRef = useRef(false);
  // Only small screens act on this (see _floating-actions.scss): there the
  // buttons sit on top of the text.
  const isHiddenWhileReading = useHiddenWhileReading() && !isPothiTocOpen;

  useEffect(() => {
    const footer = document.querySelector('.footer') as HTMLElement | null;
    if (!footer) return;

    const updateOffset = () => {
      if (!isFooterVisibleRef.current) return;
      const footerTop = footer.getBoundingClientRect().top;
      setFooterOffset(Math.max(0, window.innerHeight - footerTop + 8));
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isFooterVisibleRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          updateOffset();
          window.addEventListener('scroll', updateOffset, { passive: true });
        } else {
          setFooterOffset(0);
          window.removeEventListener('scroll', updateOffset);
        }
      },
      { threshold: 0 }
    );

    observer.observe(footer);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', updateOffset);
    };
  }, []);

  useEffect(() => {
    const syncNativeFullscreen = () => {
      const nextFullscreen = Boolean(getNativeFullscreenElement());
      setIsNativeFullscreen(nextFullscreen);
      dispatch(setFullScreenModeAction(nextFullscreen));
      document.body.classList.toggle('fullscreen-view', nextFullscreen);
    };

    document.addEventListener('fullscreenchange', syncNativeFullscreen);
    document.addEventListener('webkitfullscreenchange', syncNativeFullscreen);

    if (getNativeFullscreenElement()) {
      syncNativeFullscreen();
    }

    return () => {
      document.removeEventListener('fullscreenchange', syncNativeFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncNativeFullscreen);
    };
  }, [dispatch]);

  useEffect(() => {
    document.body.classList.toggle('fullscreen-view', isFullscreen);
  }, [isFullscreen]);

  const isShowNothing = !isShowFullScreen && !isShowScrollToTop && !isShowPothiToc;
  if (isShowNothing) return null;

  const handleScrollToTop = () => {
    clickEvent({ action: ACTIONS.SCROLL_TO_TOP, label: 'floating_action' });
    dispatch(setAutoScrolling(false));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setAppFullscreen = (nextFullscreen: boolean) => {
    dispatch(setFullScreenModeAction(nextFullscreen));
    document.body.classList.toggle('fullscreen-view', nextFullscreen);
  };

  const handleFullScreen = async () => {
    const shouldEnterFullscreen = !isFullscreen;
    clickEvent({ action: ACTIONS.FULLSCREEN_TOGGLED, label: shouldEnterFullscreen ? 'enter' : 'exit' });

    try {
      if (shouldEnterFullscreen) {
        rememberPageReadingPlace();
        if (canUseNativeFullscreen()) {
          await requestNativeFullscreen();
        }
        setAppFullscreen(true);
        return;
      }

      if (getNativeFullscreenElement()) {
        await exitNativeFullscreen();
      }
      setAppFullscreen(false);
    } catch {
      setAppFullscreen(shouldEnterFullscreen);
    }
  };

  const handleToggleToc = () => {
    clickEvent({ action: ACTIONS.TOP_NAV_CLICKED, label: 'mypothi:toc-toggle' });
    dispatch(setPothiTocOpen(!isPothiTocOpen));
  };

  return (
    <div
      className={`floating-actions${isHiddenWhileReading ? ' floating-actions--reading' : ''}`}
      style={footerOffset > 0 ? { bottom: footerOffset } : undefined}
    >
      {isShowPothiToc && (
        <PrimaryButton
          mode="icon"
          shape="circle"
          size="sm"
          aria-label={isPothiTocOpen ? 'Close Table of Contents' : 'Open Table of Contents'}
          title="Table of Contents"
          onClick={handleToggleToc}
        >
          <Icon name="list" className="sui-icon--base" />
        </PrimaryButton>
      )}
      {isShowScrollToTop && (
        <PrimaryButton
          mode="icon"
          shape="rounded-md"
          size="sm"
          variant="secondary"
          aria-label="Scroll to top"
          onClick={handleScrollToTop}
        >
          <Icon name="chevron-up" className="sui-icon--base" />
        </PrimaryButton>
      )}
      {/* Hidden once already in fullscreen — Present (rendered for
          fullScreenMode) has its own exit button, so this floating one would
          just be a redundant second "Exit fullscreen" control. Still shown
          as the entry point on normal pages, where fullScreenMode is false. */}
      {isShowFullScreen && !fullScreenMode && (
        <PrimaryButton
          mode="icon"
          shape="rounded-md"
          size="sm"
          variant="secondary"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          onClick={handleFullScreen}
        >
          <Icon name={isFullscreen ? 'minimize' : 'maximize'} className="sui-icon--base" />
        </PrimaryButton>
      )}
    </div>
  );
};

export default FloatingActions;
