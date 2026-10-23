import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';

import ShabadContent from '../ShabadContent';
import Fetch from '../Fetch';
import ShabadSkeleton from '@/pages/Shabad/ShabadSkeleton';
import { pageView } from '../../util/analytics';
import { getBaaniUrl, getRouteValue, getPageView, getGurbani } from './utils';
import { routes } from './constants';
import GenericError, { BalpreetSingh } from '../GenericError';
import { PrimaryButton } from '@khalisfoundation/sikhi-ui';
import { TEXTS } from '@/constants/texts';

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

  // The Amrit Keertan API takes a numeric id; anything else in the URL is a
  // bad link. (A Sundar Gutka slug is mapped to its id by the page.)
  if (shabadId !== undefined && !/^\d+$/.test(shabadId)) {
    return (
      <GenericError
        title={TEXTS.SHABAD_NOT_FOUND}
        description={TEXTS.SHABAD_NOT_FOUND_DESCRIPTION(String(id))}
        image={BalpreetSingh}
      />
    );
  }

  return (
    <Fetch url={`${baaniUrl}`}>
      {({ data, loading, error, refetch }) => {
        if (loading) {
          return <ShabadSkeleton label="Loading Gurbani" shabadCount={1} />;
        }
        // A failed request, or a body without verses: an error with Retry,
        // not a throw that took the whole page down.
        if (error || !Array.isArray(data?.verses)) {
          const timedOut = error instanceof Error && error.message === TEXTS.TIMEOUT_ERROR;
          return (
            <GenericError
              title={timedOut ? TEXTS.TIMEOUT_ERROR : TEXTS.LOAD_ERROR}
              description={timedOut ? TEXTS.TIMEOUT_ERROR_DESCRIPTION : TEXTS.LOAD_ERROR_DESCRIPTION}
              image={BalpreetSingh}
              actions={
                <PrimaryButton variant="outline" size="sm" shape="circle" onClick={refetch}>
                  Try again
                </PrimaryButton>
              }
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
