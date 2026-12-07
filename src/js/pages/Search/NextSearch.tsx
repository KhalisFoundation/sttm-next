'use client';

import React, { useEffect } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useSearchParams } from 'next/navigation';
import { useDispatch } from 'react-redux';
import { setSearchTabIndex } from '@/features/search/searchSlice';
import Layout from '@/components/Layout';
import Search from '@/pages/Search';
import TabbedSearch from '@/components/Search/TabbedSearch';
import { toAngURL } from '@/util';
import {
  DEFAULT_SEARCH_SOURCE,
  DEFAULT_SEARCH_TYPE,
  DEFAULT_SEARCH_WRITER,
  DEFAULT_SEARCH_RAAG,
  SEARCH_TYPES,
  toSearchSource,
} from '@/constants';

export default function NextSearch() {
  const searchParams = useSearchParams();

  const type = searchParams.get('type') || String(DEFAULT_SEARCH_TYPE);
  const source = toSearchSource(searchParams.get('source'), String(DEFAULT_SEARCH_SOURCE));
  const q = searchParams.get('q') || '';
  const offset = searchParams.get('offset') || '1';
  const writer = searchParams.get('writer') || String(DEFAULT_SEARCH_WRITER);
  const raag = searchParams.get('raag') || String(DEFAULT_SEARCH_RAAG);
  const autoDetectGurmukhi = searchParams.get('autoDetectGurmukhi') || '';

  const dispatch = useDispatch();
  const searchTabIndex = useAppSelector((state) => state.search?.searchTabIndex ?? 0);

  // The search page is always the Search tab; Ask Khalis AI lives on the Shabad
  // page (the /search?type=ask redirect below sends those queries there). Reset
  // on mount so a persisted AI tab doesn't leave this page on the AI tab.
  useEffect(() => {
    dispatch(setSearchTabIndex(0));
  }, [dispatch]);

  // Redirect ANG searches to the ang viewer
  if (parseInt(type, 10) === SEARCH_TYPES.ANG) {
    if (typeof window !== 'undefined') {
      window.location.replace(toAngURL({ ang: Number(q), source }));
    }
    return null;
  }

  // Ask Khalis AI is served on the Shabad page — send legacy /search?type=9
  // links there instead of the (removed) gurbanichatbot results list.
  if (parseInt(type, 10) === SEARCH_TYPES.ASK_A_QUESTION) {
    if (typeof window !== 'undefined') {
      window.location.replace(
        `/shabad?type=${SEARCH_TYPES.ASK_A_QUESTION}&q=${encodeURIComponent(q)}&source=${source}`,
      );
    }
    return null;
  }

  return (
    <Layout
      defaultQuery={q}
      title="Search Results - SikhiToTheMax"
    >
      <div className="search-results-page">
        <TabbedSearch
          className="search-results-tabbed"
          defaultQuery={q}
          defaultType={parseInt(type, 10)}
          defaultSource={source}
          defaultWriter={writer}
          defaultRaag={raag}
          defaultAutoDetectGurmukhi={!!autoDetectGurmukhi}
          showFilters
          wrapperVariant="default"
          submitOnChangeOf={['type', 'source', 'writer', 'raag']}
        />

        {/* Results show on the Search tab (Ask Khalis AI is on the Shabad page). */}
        {searchTabIndex === 0 && (
          <Search
            q={q}
            type={parseInt(type, 10)}
            source={source}
            offset={parseInt(offset, 10)}
            writer={writer}
            raag={raag}
            autoDetectGurmukhi={!!autoDetectGurmukhi}
          />
        )}
      </div>
    </Layout>
  );
}
