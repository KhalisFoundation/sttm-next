import React from 'react';
import { PrimaryButton } from '@khalisfoundation/sikhi-ui';
import Fetch, { type FetchState } from '../components/Fetch';
import GenericError, { BalpreetSingh } from '../components/GenericError';
import { TEXTS } from '../constants';
import { Stub } from './Search/Layout';

interface PageLoaderProps {
  url: string;
  /** Called with `loading` set while loading, then with the `data`. */
  children: (state: { loading: boolean; data: FetchState['data'] }) => React.ReactNode;
  /**
   * Hand a JSON error body ({ error: … } from BaniDB) to `children` as data
   * instead of showing the generic error, for pages that word it themselves
   * (Hukamnama's "no hukamnama for that date").
   */
  errorBodyIsData?: boolean;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object';

/**
 * Loads a page's data and shows it. A failed or unusable response gives an
 * error with Retry *inside* the reading pane: the header, search and side
 * panels keep working. (It used to throw, which replaced the whole page.)
 */
const PageLoader = ({ url, children, errorBodyIsData = false }: PageLoaderProps) => {
  if (url) {
    return (
      <Fetch url={url}>
        {({ data, error, loading, refetch }) => {
          if (loading) return children({ loading, data: undefined });
          if (error && errorBodyIsData && isObject(data) && 'error' in data) {
            return children({ loading, data });
          }
          if (error || !isObject(data)) {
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
          return children({ loading, data });
        }}
      </Fetch>
    );
  }
  return <Stub />
};

export default PageLoader;
