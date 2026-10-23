import React from 'react';
import { buildApiUrl } from '@sttm/banidb';
import { SEARCH_TYPES, TEXTS } from '../../constants';
import PageLoader from '../PageLoader';
import GenericError, { SachKaur } from '../../components/GenericError';
import Layout, { Stub } from './Layout';

interface SearchProps {
  q: string;
  type?: number;
  source?: string;
  offset?: number;
  writer?: string;
  raag?: string;
  autoDetectGurmukhi?: boolean;
}

const Search: React.FC<SearchProps> = ({
  q,
  type,
  source = 'all',
  offset = 0,
  writer,
  raag,
  autoDetectGurmukhi,
}) => {
  // Prepare API parameters
  const apiParams: Record<string, string | number | boolean | undefined> = { q, type, source, offset, writer, API_URL: process.env.API_URL };
  if (raag && raag !== 'all') {
    apiParams.raag = raag;
  }
  if (autoDetectGurmukhi) {
    apiParams.isGurmukhi = 1;
  }

  const url = encodeURI(buildApiUrl(apiParams));

  if (q === '') {
    return (
      <GenericError
        title={TEXTS.EMPTY_QUERY}
        description={TEXTS.EMPTY_QUERY_DESCRIPTION}
        image={SachKaur}
      />
    );
  }

  return (
    <PageLoader url={url}>
      {({ loading, data }: { loading: boolean; data: any }) => {
        if (loading) return <Stub />;
        // The request succeeded but the body isn't a results page: say so
        // rather than showing the skeleton forever.
        if (!data?.resultsInfo) {
          return (
            <GenericError
              title={TEXTS.LOAD_ERROR}
              description={TEXTS.LOAD_ERROR_DESCRIPTION}
              image={SachKaur}
            />
          );
        }

        const { resultsInfo, verses } = data;
        const totalPages = Math.max(1, Math.floor(Number(resultsInfo.pages?.totalPages)) || 1);

        return (
          <Layout
            pages={Array.from(Array(totalPages), (_, i) => i + 1)}
            totalResults={resultsInfo.totalResults || 0}
            resultsCount={resultsInfo.pageResults || 0}
            offset={offset}
            shabads={verses}
            q={q}
            type={type ?? SEARCH_TYPES.FIRST_LETTERS}
            source={source}
            writer={writer}
            raag={raag}
            autoDetectGurmukhi={autoDetectGurmukhi}
          />
        );
      }}
    </PageLoader>
  );
};

export default Search;
