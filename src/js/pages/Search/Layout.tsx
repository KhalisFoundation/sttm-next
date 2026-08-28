import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { Pagination } from '@sikhi-ui/core';
import { toShabadURL, toSearchURL } from '../../util';
import { TYPES, SOURCES, PLACEHOLDERS, TEXTS } from '../../constants';
import {
  ACTIONS,
  pageView,
  errorEvent,
  clickEvent,
  trackEvent,
  getSearchFlowId,
} from '../../util/analytics';
import GenericError, { SachKaur } from '../../components/GenericError';
import SearchResults from '../../components/Search/SearchResults/SearchResults';
import SearchResultsSkeleton from '../../components/Search/SearchResults/SearchResultsSkeleton';

export function Stub() {
  return <SearchResultsSkeleton />;
}

interface LayoutProps {
  pages: number[];
  offset: number;
  q: string;
  type: number;
  source: string;
  resultsCount: number | string;
  totalResults: number | string;
  shabads: Array<{ shabadId: string | number; verseId: string | number; [key: string]: unknown }>;
  autoDetectGurmukhi?: boolean;
  [key: string]: unknown;
}

const Layout: React.FC<LayoutProps> = ({ pages, offset, q, type, source, resultsCount, totalResults, shabads, autoDetectGurmukhi, ...props }) => {
  const router = useRouter();
  // Ties this result set (and its clicks) back to the search that produced it,
  // when the user arrived via a search submit (see util/analytics/search-flow).
  const flowId = getSearchFlowId(q);

  useEffect(() => {
    pageView(toSearchURL({ query: q, type, source, offset, autoDetectGurmukhi }));
    // Q1: the search funnel-closer. result_count===0 is the zero-result signal
    // (no query text — see the privacy policy, only the length dimension ships).
    trackEvent(ACTIONS.SEARCH_RESULTS_SHOWN, {
      result_count: Number(totalResults) || 0,
      search_type: type,
      source,
      page: offset,
      query_length: q ? q.length : 0,
      flow_id: flowId,
    });
  }, []);

  const handlePageClick = (pageNumber: number) => {
    if (pageNumber === offset) {
      return;
    }

    clickEvent({ action: TEXTS.OPEN_PAGE, label: pageNumber });
    window.scrollTo(0, 0);

    router.push(toSearchURL({
      query: q,
      type,
      source,
      offset: pageNumber,
      autoDetectGurmukhi,
    }));
  };

  if (parseInt(String(resultsCount), 10) === 0) {
    const className = PLACEHOLDERS[type][1] === true ? '' : 'gurbani-font';

    errorEvent({
      action: ACTIONS.NO_RESULTS_FOUND,
      label: `q:${q},source:${source},type:${type}`,
    });

    return (
      <GenericError
        title={
          <>
            {TEXTS.NO_RESULTS_FOUND}{' '}
            <span className={className}>{`"${q}"`}</span>
          </>
        }
        description={
          <>
            {TEXTS.NO_RESULTS_FOUND_DESCRIPTION(SOURCES[source as keyof typeof SOURCES], TYPES[type])}
            <a
              href="https://support.khalisfoundation.org/support/home"
              rel="noopener"
              aria-label={TEXTS.HELP_SECTION}
            >
              {TEXTS.HELP_SECTION}
            </a>
            .
          </>
        }
        image={SachKaur}
      />
    );
  }

  // I'm feeling lucky
  if (parseInt(String(resultsCount), 10) === 1) {
    const [shabad] = shabads;
    router.replace(toShabadURL({ shabad, q, type, source }));
    return null;
  }

  return (
    <>
      <SearchResults
        q={q}
        type={type}
        source={source}
        shabads={shabads}
        flowId={flowId}
        {...props}
      />

      <Pagination
        className="search-results-pagination"
        currentPage={offset}
        pages={pages}
        onPageClick={handlePageClick}
      />
    </>
  );
};

export default Layout;
