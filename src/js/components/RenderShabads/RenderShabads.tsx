import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';

import ShabadContent from '../ShabadContent';
import Fetch from '../Fetch';
import ShabadSkeleton from '@/pages/Shabad/ShabadSkeleton';
import GenericError, { BalpreetSingh } from '@/components/GenericError';
import { TEXTS } from '@/constants/texts';
import { pageView } from '../../util/analytics';
import { getBaaniUrl, getRouteValue, getPageView, getGurbani } from './utils';
import { routes } from './constants';

interface IRenderShabadsProps {
  sundarGutkaBaaniId?: string | number;
}

export const RenderShabads: React.FC<IRenderShabadsProps> = ({
  sundarGutkaBaaniId,
}) => {
  const pathname = usePathname();

  // Extract shabadId from URL (e.g. /amrit-keertan/shabads/123 → 123)
  const pathParts = pathname.split('/');
  const shabadIdIndex = pathParts.indexOf('shabads') + 1;
  const shabadId = shabadIdIndex > 0 ? pathParts[shabadIdIndex] : undefined;

  const id = shabadId || sundarGutkaBaaniId || '';
  const routeValue = getRouteValue(pathname);
  const baaniUrl = getBaaniUrl({ id, routeValue });
  const pageViewUrl = getPageView({ id, routeValue });

  useEffect(() => {
    pageView(`${pageViewUrl}`);
    // Just making sure that we are always on top of page
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pageViewUrl]);

  return (
    <Fetch url={`${baaniUrl}`}>
      {({ data, loading, error }) => {
        if (loading) {
          return <ShabadSkeleton label="Loading Gurbani" shabadCount={1} />;
        }
        // No id (an unknown bani name), a failed request, or an answer with no
        // verses: say so, instead of crashing on the missing data.
        if (!id || error || !Array.isArray(data?.verses)) {
          return (
            <GenericError
              title={TEXTS.BAANI_NOT_FOUND}
              description={TEXTS.BAANI_NOT_FOUND_DESCRIPTION}
              image={BalpreetSingh}
            />
          );
        }

        return (
          <ShabadContent
            type="shabad"
            // "bani" for Sundar Gutka baanies, "shabad" for Amrit Keertan shabads.
            baniType={routeValue === routes.sundarGutka ? 'bani' : 'shabad'}
            info={data.baniInfo || data.shabadInfo}
            nav={data.nav}
            gurbani={getGurbani({ data, routeValue })}
          />
        );
      }}
    </Fetch>
  );
};
