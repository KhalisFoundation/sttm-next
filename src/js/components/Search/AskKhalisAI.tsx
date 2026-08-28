import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SearchBar, useSpeechRecognition } from '@sikhi-ui/core';
import type { SearchBarProps } from '@sikhi-ui/core';
// Filters (source / writer / raag) are hidden for Khalis AI for now. The code is
// kept, commented, so it can be re-enabled — imports, state, the writer/raag
// fetch, the `filters` object, and the SearchBar props are all commented below.
// import { getWriterList, getRaagList } from '@/util';
import { SEARCH_TYPES } from '@/constants';
import { clickEvent, errorEvent, trackEvent, ACTIONS } from '@/util/analytics';
import { ROUTES } from '@/routes';

// interface Writer {
//   writerID: number | string;
//   writerEnglish: string;
// }

// interface Raag {
//   raagID: number | string;
//   raagEnglish: string;
// }

interface AskKhalisAIProps {
  className?: string;
  wrapperVariant?: SearchBarProps['wrapperVariant'];
  defaultQuery?: string;
  defaultSource?: string;
  defaultWriter?: string;
  defaultRaag?: string;
  /**
   * When provided, submitting asks a follow-up in place (calls onSubmit with the
   * question and clears the input) instead of navigating to the shabad page.
   * Used by the side-panel composer to continue an existing chat.
   */
  onSubmit?: (question: string) => void;
}

export const AskKhalisAI = ({
  className,
  wrapperVariant,
  defaultQuery = '',
  defaultSource = 'all',
  onSubmit,
  // Filters hidden — defaultWriter / defaultRaag unused for now.
  // defaultWriter = 'all',
  // defaultRaag = 'all',
}: AskKhalisAIProps) => {
  const router = useRouter();
  const [query, setQuery] = useState(defaultQuery);
  const [source] = useState(defaultSource);
  // Filters hidden for now — writer/raag selection state + option lists commented.
  // const [source, setSource] = useState(defaultSource);
  // const [writer, setWriter] = useState(defaultWriter);
  // const [raag, setRaag] = useState(defaultRaag);
  // const [writers, setWriters] = useState<Writer[]>([]);
  // const [raags, setRaags] = useState<Raag[]>([]);

  // useEffect(() => {
  //   getWriterList().then((list: Writer[]) => setWriters(list));
  //   getRaagList().then((list: Raag[]) => setRaags(list));
  // }, []);

  // const sourceFilterKey = source as keyof typeof SOURCE_WRITER_FILTER;
  // const filters = {
  //   source: {
  //     options: Object.entries(SOURCES).map(([value, label]) => ({ value, label })),
  //     position: 'right' as const,
  //   },
  //   raag: {
  //     options: raags.map((r) => ({
  //       value: String(r.raagID),
  //       label: r.raagEnglish,
  //     })),
  //     position: 'right' as const,
  //   },
  //   writer: {
  //     options: writers
  //       ?.filter((e) =>
  //         source === 'G' || source === 'A'
  //           ? !(SOURCE_WRITER_FILTER[sourceFilterKey] as (string | number)[]).includes(e.writerID)
  //           : source !== 'all' && sourceFilterKey in SOURCE_WRITER_FILTER
  //             ? (SOURCE_WRITER_FILTER[sourceFilterKey] as (string | number)[]).includes(e.writerID)
  //             : true
  //       )
  //       .map((w) => ({
  //         value: String(w.writerID),
  //         label: w.writerEnglish,
  //       })) || [],
  //     position: 'right' as const,
  //   },
  // };

  const handleChange = (values: Record<string, string | undefined>) => {
    if (values.query !== undefined && values.query !== query) {
      setQuery(values.query);
    }
    // Filters hidden — source/writer/raag changes are commented out.
    // if (values.source !== undefined && values.source !== source) {
    //   setSource(values.source);
    //   setWriter('all');
    // }
    // if (values.raag !== undefined && values.raag !== raag) {
    //   setRaag(values.raag);
    // }
    // if (values.writer !== undefined && values.writer !== writer) {
    //   setWriter(values.writer);
    // }
  };

  const [isSearching, setIsSearching] = useState(false);

  const handleSearch = async (queryOverride?: string) => {
    const activeQuery = queryOverride ?? query;
    if (!activeQuery.trim() || isSearching) return;
    trackEvent(ACTIONS.ASK_SUBMITTED, { query_length: activeQuery.length, source });

    // Follow-up in an existing chat: hand off in place (no navigation) and clear
    // the composer so it's ready for the next question.
    if (onSubmit) {
      onSubmit(activeQuery.trim());
      setQuery('');
      return;
    }

    setIsSearching(true);
    // Start a new chat: hand off to the shabad page without a shabad id — the
    // Khalis AI turn runs there (resolving the primary shabad + a grounded
    // answer) so the loading and progress show on the shabad page itself.
    router.push(
      `${ROUTES.SHABAD}?type=${SEARCH_TYPES.ASK_A_QUESTION}&q=${encodeURIComponent(activeQuery)}&source=${source}`,
    );
    setIsSearching(false);
  };

  const speech = useSpeechRecognition({
    lang: 'en-US',
    onResult: (transcript) => {
      clickEvent({ action: ACTIONS.ASK_VOICE_INPUT_SUCCEEDED, label: transcript });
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
      values={{ query, source }}
      // Filters hidden for Khalis AI for now.
      // filters={filters}
      onChange={handleChange}
      onSearch={() => handleSearch()}
      onMicClick={speech.isSupported ? () => {
        clickEvent({ action: ACTIONS.ASK_VOICE_INPUT_STARTED, label: 'ask_tab' });
        speech.toggle();
      } : undefined}
      isRecording={speech.isListening}
      stream={speech.stream}
      placeholder="Ask a question from Gurbani..."
      // enableFilters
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
