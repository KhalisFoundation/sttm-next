import React, { useState, useEffect, useRef, useCallback } from 'react';
import { buildApiUrl } from '@sttm/banidb';
import { SEARCH_TYPES, TEXTS, GURBANIBOT_THRESHOLD } from '../../constants';
import { trackEvent, ACTIONS } from '../../util/analytics';
import PageLoader from '../PageLoader';
import GenericError, { SachKaur } from '../../components/GenericError';
import Layout, { Stub } from './Layout';

interface ChatBotPayload {
  VerseID: string;
  SourceID: string;
  WriterID: number;
  RaagID: number;
  ShabadID: number;
}

interface ChatBotResult {
  Score: number;
  Payload: ChatBotPayload;
}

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
  const [searchURL, setSearchURL] = useState('');
  const verseIdListRef = useRef<string[]>([]);

  const fetchChatBotResults = useCallback(() => {
    const isChatBot = type === SEARCH_TYPES.ASK_A_QUESTION;

    if (!isChatBot) {
      setSearchURL('');
      return;
    }

    const processedQuery = [...q.matchAll(/[a-zA-Z0-9 ]/g)].join('');
    const semanticApi = encodeURI(
      `${process.env.GURBANIBOT_URL}search/?query=${processedQuery}&count=20`
    );

    fetch(semanticApi)
      .then((response) => response.json())
      .then((semanticData: { results: ChatBotResult[] }) => {
        verseIdListRef.current = semanticData.results.flatMap((dataObj) => {
          if (dataObj.Score >= GURBANIBOT_THRESHOLD) return [];
          const { VerseID, SourceID, WriterID, RaagID } = dataObj.Payload;

          if (source !== 'all' && SourceID !== source) return [];
          if (writer && writer !== 'all' && String(WriterID) !== String(writer)) return [];
          if (raag && raag !== 'all' && String(RaagID) !== String(raag)) return [];

          return VerseID;
        });

        if (verseIdListRef.current.length === 0) {
          setSearchURL('empty');
          return;
        }

        setSearchURL(
          `${process.env.API_URL}search-results/${verseIdListRef.current.toString()}?page=${offset}`
        );
      })
      .catch((err) => {
        console.error('err.message', err.message);
        // Don't ship err.message (free text) — send a typed reason only.
        trackEvent(ACTIONS.ASK_REQUEST_FAILED, { reason: err?.name ?? 'error' });
      });
  }, [q, type, source, writer, raag, offset]);

  useEffect(() => {
    fetchChatBotResults();
  }, [fetchChatBotResults]);

  const isChatBot = type === SEARCH_TYPES.ASK_A_QUESTION;

  // Prepare API parameters
  const apiParams: Record<string, any> = { q, type, source, offset, writer, API_URL: process.env.API_URL };
  if (raag && raag !== 'all') {
    apiParams.raag = raag;
  }
  if (autoDetectGurmukhi) {
    apiParams.isGurmukhi = 1;
  }

  let url = isChatBot ? searchURL : buildApiUrl(apiParams);
  url = encodeURI(url);

  if (q === '') {
    return (
      <GenericError
        title={TEXTS.EMPTY_QUERY}
        description={TEXTS.EMPTY_QUERY_DESCRIPTION}
        image={SachKaur}
      />
    );
  }

  // Chatbot search returned no matching results for the selected filters
  if (isChatBot && searchURL === 'empty') {
    return (
      <Layout
        pages={[]}
        totalResults={0}
        resultsCount={0}
        offset={offset}
        shabads={[]}
        q={q}
        type={type}
        source={source}
        writer={writer}
        raag={raag}
        autoDetectGurmukhi={autoDetectGurmukhi}
      />
    );
  }

  return (
    <PageLoader url={url}>
      {({ loading, data }: { loading: boolean; data: any }) => {
        if (loading || data === undefined || !data.resultsInfo) return <Stub />;

        const { resultsInfo, verses } = data;

        return (
          <Layout
            pages={Array.from(
              Array(parseInt(resultsInfo.pages.totalPages)),
              (_, i) => i + 1
            )}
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
