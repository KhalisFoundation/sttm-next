import type { AngPage, GurbaniVerse } from '@/types/shabad';
import React, { useEffect, useCallback } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';

import GenericError, { BalpreetSingh } from '@/components/GenericError';
import ShabadContent from '@/components/ShabadContent';
import { saveAng, errorEvent, pageView, ACTIONS, isShowSehajPaathModeRoute } from '@/util';
import { SOURCES, TEXTS } from '@/constants';
import { ROUTES } from '@/routes';

import { useKeydownEventHandler } from '@/hooks';
import { useFetchAngData } from '../hooks/use-fetch-ang-data';
import { changeHighlightedPankti } from '../utils';
import { createAngTitle } from '@/util/ang/create-ang-page-title';
import { ShabadInfo } from '@/types/shabad';
import AngSkeleton from './AngSkeleton';
import { PrimaryButton } from '@khalisfoundation/sikhi-ui';

export const Stub = () => <AngSkeleton />;

type Sources = keyof typeof SOURCES
interface IAngProps {
  ang: number
  source: Sources
  highlight?: number
  navArrows?: {
    hasPrevious: boolean;
    hasNext: boolean;
    onPrevious: () => void;
    onNext: () => void;
    previousLabel?: string;
    nextLabel?: string;
  }
}

const Ang: React.FC<IAngProps> = ({
  ang,
  source,
  highlight,
  navArrows,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const sehajPaathMode = useAppSelector(state => state.sehajPaathMode);
  const isLoadingAng = useAppSelector(state => state.isLoadingAng);

  // We keep track whether at this particular url/route can we make sehaj paath functional even if the global state for it is true
  const isSehajPaathModeRoute = isShowSehajPaathModeRoute(pathname);
  const isSehajPaathMode = sehajPaathMode && isSehajPaathModeRoute;

  const { errorFetchingAngData, angsDataMap, retryAngFetch } = useFetchAngData({ ang, source, isSehajPaathMode });
  const angData = angsDataMap[ang];

  useEffect(() => {
    document.title = createAngTitle({ ang, source });
    pageView(`/ang?ang=${ang}&source=${source}`);
  }, [ang, source])

  const changeHighlightedPanktiHandler = useCallback(changeHighlightedPankti({
    ang,
    source,
    highlight: highlight || 1,
    angData,
    history: router
  }),
    [ang, source, highlight, angData, router]) as unknown as EventListener;
  useKeydownEventHandler(changeHighlightedPanktiHandler)

  // There is not an error, neither loading for ang going on nor there is ang data then it's first time render
  const isInitialRender = !errorFetchingAngData && !isLoadingAng && !angsDataMap[ang];

  if (source === 'G') {
    saveAng(ang);
  }

  // Keep accumulated pages mounted in Sehaj Paath so loading another Ang does not collapse the reader.
  if (!isSehajPaathMode) {
    if (isLoadingAng || isInitialRender) {
      return <Stub />
    }
  }

  // BaniDB couldn't be reached, or took too long: an error with Retry, not
  // "Ang not found".
  if (errorFetchingAngData === 'timeout' || errorFetchingAngData === 'failed') {
    const timedOut = errorFetchingAngData === 'timeout';
    return (
      <GenericError
        title={timedOut ? TEXTS.TIMEOUT_ERROR : TEXTS.LOAD_ERROR}
        description={timedOut ? TEXTS.TIMEOUT_ERROR_DESCRIPTION : TEXTS.LOAD_ERROR_DESCRIPTION}
        image={BalpreetSingh}
        actions={
          <PrimaryButton variant="outline" size="sm" shape="circle" onClick={retryAngFetch}>
            Try again
          </PrimaryButton>
        }
      />
    );
  }

  if (errorFetchingAngData) {
    errorEvent({
      action: ACTIONS.ANG_NOT_FOUND,
      label: `ang: ${ang}, source: ${source}`,
    });
    return (
      <GenericError
        title={TEXTS.ANG_NOT_FOUND}
        description={
          <>
            {TEXTS.ANG_NOT_FOUND_DESCRIPTION(ang.toString(), SOURCES[source])}
            <Link href={`${ROUTES.HELP}#Desktop-i-cant-find-my-shabad.`}>
              {' '}
              {TEXTS.HELP_SECTION}
            </Link>{' '}
            or
            <Link href={ROUTES.BANI_INDEX}> {TEXTS.INDEX_SECTION}</Link>.
          </>
        }
        image={BalpreetSingh}
      />
    )
  }

  let nav = {};
  let info: ShabadInfo | null = null;
  if (angData) {
    nav = Array.isArray(angData.navigation) ? {} : angData.navigation;
    const firstVerse = angData.page?.[0];
    info = {
      source: angData.source,
      ...(firstVerse && {
        raag: firstVerse.raag,
        writer: firstVerse.writer,
      }),
    };
  }

  const pages = Object.values(angsDataMap).filter(pageData => !!pageData) as AngPage[];
  const gurbani = !angData ? null : isSehajPaathMode ? null : angData.page;


  return (
    <ShabadContent
      type="ang"
      isMultiPage={isSehajPaathMode}
      isLoadingContent={isLoadingAng}
      gurbani={gurbani}
      pages={pages}
      highlight={highlight || 1}
      nav={nav}
      info={(info ?? {}) as GurbaniVerse}
      navArrows={navArrows}
    />
  )
}

export default React.memo(Ang);
