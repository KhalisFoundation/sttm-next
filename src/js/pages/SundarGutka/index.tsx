import React, { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { Skeleton } from '@khalisfoundation/sikhi-ui';
import SmartBanner from '@/components/SmartBanner';
import { FolderGridSkeleton } from './FolderGridSkeleton';
import { RenderShabads } from '@/components/RenderShabads';
import { FolderGrid } from './FolderGrid';
import { useSundarGutka } from './use-sundar-gutka';
import { pageView } from '@/util/analytics';
import { ROUTES } from '@/routes';
import { baaniNameToIdMapper } from './utils';
import { safeDecodeURIComponent as decodeURIComponentSafe } from '@/util/url/safe-decode';
import GenericError, { BalpreetSingh } from '@/components/GenericError';
import { TEXTS } from '@/constants/texts';

const SundarGutka: React.FC = () => {
  const pathname = usePathname();
  const { baanies, isLoading } = useSundarGutka();
  const prevPathname = useRef(pathname);
  // Folder sync runs app-wide in <PothiSyncManager> (app/providers.tsx).

  const isSundarGutkaHome = pathname === ROUTES.SUNDAR_GUTKA;
  const baaniIdOrName = pathname.split('/')[2];
  const baaniId = baanies
    ? baaniNameToIdMapper(baanies, baaniIdOrName)
    : baaniIdOrName;

  useEffect(() => {
    if (isSundarGutkaHome) {
      pageView(ROUTES.SUNDAR_GUTKA);
    }
  }, []);

  useEffect(() => {
    if (prevPathname.current !== pathname) {
      if (isSundarGutkaHome) {
        pageView(ROUTES.SUNDAR_GUTKA);
      }
      window.scrollTo(0, 0);
      prevPathname.current = pathname;
    }
  }, [pathname, isSundarGutkaHome]);

  return (
    <>
      <SmartBanner key="sundarGutka" title="Sundar Gutka" />
      {isLoading ? (
        isSundarGutkaHome ? (
          <FolderGridSkeleton />
        ) : (
          <div className="sg-skeleton" aria-hidden="true">
            <Skeleton variant="text" count={8} />
          </div>
        )
      ) : isSundarGutkaHome ? (
        <FolderGrid />
      ) : baanies?.length && baaniId === undefined ? (
        // The list loaded and no Bani has this name or id.
        <GenericError
          title={TEXTS.BAANI_NOT_FOUND}
          description={TEXTS.BAANI_NOT_FOUND_DESCRIPTION(decodeURIComponentSafe(baaniIdOrName))}
          image={BalpreetSingh}
        />
      ) : (
        <RenderShabads sundarGutkaBaaniId={baaniId} />
      )}
    </>
  );
};

export default SundarGutka;
