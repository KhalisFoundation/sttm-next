import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { Pagination } from '@sikhi-ui/core';
import { toShabadURL, toSearchURL } from '../../util';
import { TYPES, SOURCES, PLACEHOLDERS, TEXTS } from '../../constants';
import {
  pageView,
  clickEvent,
  trackFlowStep,
} from '../../util/analytics';
import GenericError, { SachKaur } from '../../components/GenericError';
import SearchResults from '../../components/Search/SearchResults/SearchResults';
import SearchResultsSkeleton from '../../components/Search/SearchResults/SearchResultsSkeleton';

export function Stub() {
  return <SearchResultsSkeleton />;
}

interface LayoutProps {
  pages: number;
  offset: number;
  q: string;
  type: number;
  source: string;
  resultsCount: number | string;
  shabads: any[];
  autoDetectGurmukhi?: boolean;
  [key: string]: any;
}

const Layout: React.FC<LayoutProps> = ({ pages, offset, q, type, source, resultsCount, shabads, autoDetectGurmukhi, ...props }) => {
  const router = useRouter();

  useEffect(() => {
    pageView(toSearchURL({ q, type, source, offset, autoDetectGurmukhi }));
    // Search funnel step 2: did this query return results?
    const count = parseInt(String(resultsCount), 10);
    if (count === 0) {
      trackFlowStep('search', 2, 'no_results_found', {
        search_type: type,
        source,
        query_length: q.length,
      });
    } else {
      trackFlowStep('search', 2, 'search_results_shown', {
        result_count: count,
        search_type: type,
        source,
      });
    }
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
    // Analytics for the no-results case fires once in the effect above
    // (no_results_found, search funnel step 2).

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
            {TEXTS.NO_RESULTS_FOUND_DESCRIPTION(SOURCES[source], TYPES[type])}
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
