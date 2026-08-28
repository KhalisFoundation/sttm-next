import React, { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { Skeleton } from '@sikhi-ui/core';
import SmartBanner from '@/components/SmartBanner';
import { FolderGridSkeleton } from './FolderGridSkeleton';
import { RenderShabads } from '@/components/RenderShabads';
import { FolderGrid } from './FolderGrid';
import { useSundarGutka } from './use-sundar-gutka';
import { pageView, trackEvent, ACTIONS } from '@/util/analytics';
import { ROUTES } from '@/routes';
import { baaniNameToIdMapper } from './utils';
import { useSyncFolders } from '@/hooks/use-sync-folders';

const SundarGutka: React.FC = () => {
  const pathname = usePathname();
  const { baanies, isLoading } = useSundarGutka();
  const prevPathname = useRef(pathname);
  useSyncFolders();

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

  // Single capture point for "a Sundar Gutka bani was opened" — fires once per
  // bani regardless of entry path (folder tile, side panel, or deep link), once
  // the mapper has resolved the name/id against the loaded banis list.
  const firedBaniRef = useRef<string | number | null>(null);
  useEffect(() => {
    if (isSundarGutkaHome || !baanies || !baaniId) return;
    if (firedBaniRef.current !== baaniId) {
      firedBaniRef.current = baaniId;
      trackEvent(ACTIONS.SG_BANI_OPENED, { bani_id: baaniId });
    }
  }, [baaniId, baanies, isSundarGutkaHome]);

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
      ) : (
        <RenderShabads sundarGutkaBaaniId={baaniId} />
      )}
    </>
  );
};

export default SundarGutka;
