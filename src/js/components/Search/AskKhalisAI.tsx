import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { SearchBar, useSpeechRecognition } from '@sikhi-ui/core';
import type { SearchBarProps } from '@sikhi-ui/core';
import { getWriterList, getRaagList } from '@/util';
import { SEARCH_TYPES, SOURCES, SOURCE_WRITER_FILTER, GURBANIBOT_THRESHOLD } from '@/constants';
import { clickEvent, errorEvent, ACTIONS, trackFlowStep } from '@/util/analytics';
import { ROUTES } from '@/routes';

interface Writer {
  writerID: number | string;
  writerEnglish: string;
}

interface Raag {
  raagID: number | string;
  raagEnglish: string;
}

interface AskKhalisAIProps {
  className?: string;
  wrapperVariant?: SearchBarProps['wrapperVariant'];
  defaultQuery?: string;
  defaultSource?: string;
  defaultWriter?: string;
  defaultRaag?: string;
}

export const AskKhalisAI = ({
  className,
  wrapperVariant,
  defaultQuery = '',
  defaultSource = 'all',
  defaultWriter = 'all',
  defaultRaag = 'all',
}: AskKhalisAIProps) => {
  const router = useRouter();
  const [query, setQuery] = useState(defaultQuery);
  const [source, setSource] = useState(defaultSource);
  const [writer, setWriter] = useState(defaultWriter);
  const [raag, setRaag] = useState(defaultRaag);
  const [writers, setWriters] = useState<Writer[]>([]);
  const [raags, setRaags] = useState<Raag[]>([]);

  useEffect(() => {
    getWriterList().then((list: Writer[]) => setWriters(list));
    getRaagList().then((list: Raag[]) => setRaags(list));
  }, []);

  const sourceFilterKey = source as keyof typeof SOURCE_WRITER_FILTER;
  const filters = {
    source: {
      options: Object.entries(SOURCES).map(([value, label]) => ({ value, label })),
      position: 'right' as const,
    },
    raag: {
      options: raags.map((r) => ({
        value: String(r.raagID),
        label: r.raagEnglish,
      })),
      position: 'right' as const,
    },
    writer: {
      options: writers
        ?.filter((e) =>
          source === 'G' || source === 'A'
            ? !(SOURCE_WRITER_FILTER[sourceFilterKey] as (string | number)[]).includes(e.writerID)
            : source !== 'all' && sourceFilterKey in SOURCE_WRITER_FILTER
              ? (SOURCE_WRITER_FILTER[sourceFilterKey] as (string | number)[]).includes(e.writerID)
              : true
        )
        .map((w) => ({
          value: String(w.writerID),
          label: w.writerEnglish,
        })) || [],
      position: 'right' as const,
    },
  };

  const handleChange = (values: Record<string, string | undefined>) => {
    if (values.query !== undefined && values.query !== query) {
      setQuery(values.query);
    }
    if (values.source !== undefined && values.source !== source) {
      setSource(values.source);
      setWriter('all');
    }
    if (values.raag !== undefined && values.raag !== raag) {
      setRaag(values.raag);
    }
    if (values.writer !== undefined && values.writer !== writer) {
      setWriter(values.writer);
    }
  };

  const [isSearching, setIsSearching] = useState(false);

  const handleSearch = async (queryOverride?: string) => {
    const activeQuery = queryOverride ?? query;
    if (!activeQuery.trim() || isSearching) return;
    setIsSearching(true);
    // Ask Khalis AI funnel step 1. Never send the raw query (PII).
    trackFlowStep('ask', 1, 'ask_submitted', {
      query_length: activeQuery.length,
      source,
      writer,
      raag,
    });

    try {
      const processedQuery = [...activeQuery.matchAll(/[a-zA-Z0-9 ]/g)].join('');
      const semanticApi = encodeURI(
        `${process.env.GURBANIBOT_URL}search/?query=${processedQuery}&count=20`
      );
      const response = await fetch(semanticApi);
      const data = await response.json();

      // Filter results by score threshold + source/writer/raag
      const filtered = data.results.filter((r: any) => {
        if (r.Score >= GURBANIBOT_THRESHOLD) return false;
        const { SourceID, WriterID, RaagID } = r.Payload;
        if (source !== 'all' && SourceID !== source) return false;
        if (writer && writer !== 'all' && String(WriterID) !== String(writer)) return false;
        if (raag && raag !== 'all' && String(RaagID) !== String(raag)) return false;
        return true;
      });

      if (filtered.length > 0) {
        const first = filtered[0].Payload;
        // Ask funnel step 2: results returned.
        trackFlowStep('ask', 2, 'ask_results_shown', { result_count: filtered.length });
        // Navigate to shabad page with first result, pass query for side panel
        router.push(
          `${ROUTES.SHABAD}?id=${first.ShabadID}&highlight=${first.VerseID}&q=${encodeURIComponent(activeQuery)}&type=${SEARCH_TYPES.ASK_A_QUESTION}&source=${source}`
        );
      } else {
        // No results — stay and show message
        trackFlowStep('ask', 2, 'ask_no_results', { reason: 'no_results' });
      }
    } catch (err: any) {
      trackFlowStep('ask', 2, 'ask_request_failed', { reason: err?.message || 'fetch_failed' });
    } finally {
      setIsSearching(false);
    }
  };

  const speech = useSpeechRecognition({
    lang: 'en-US',
    onResult: (transcript) => {
      clickEvent({ action: ACTIONS.ASK_VOICE_INPUT_SUCCEEDED, label: `length:${transcript.length}` });
      setQuery(transcript);
      // Auto-submit after giving React a tick to commit the query state
      setTimeout(() => handleSearch(transcript), 100);
    },
    onError: (error) => errorEvent({ action: ACTIONS.ASK_VOICE_INPUT_FAILED, label: error }),
  });

  return (
    <SearchBar
      className={className}
      variant="chat"
      wrapperVariant={wrapperVariant}
      values={{ query, source, raag, writer }}
      filters={filters}
      onChange={handleChange}
      onSearch={() => handleSearch()}
      onMicClick={speech.isSupported ? () => {
        clickEvent({ action: ACTIONS.ASK_VOICE_INPUT_STARTED, label: 'ask_tab' });
        speech.toggle();
      } : undefined}
      isRecording={speech.isListening}
      stream={speech.stream}
      placeholder="Ask a question from Gurbani..."
      enableFilters
      textareaProps={{
        'aria-label': 'Ask a question from Gurbani',
        autoFocus: true,
        autoCapitalize: 'none',
        autoComplete: 'off',
        autoCorrect: 'off',
        spellCheck: false,
      }}
    />
  );
};
