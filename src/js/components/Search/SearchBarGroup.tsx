import React, { useRef, useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';

import {
  SOURCES,
  SEARCH_TYPES,
  TYPES,
  SOURCES_WITH_ANG,
  SOURCE_WRITER_FILTER,
  PLACEHOLDERS,
} from '../../constants';

import { unicode } from 'anvaad-js';
import type { SearchBarProps } from '@sikhi-ui/core';
import { SearchBarWithVoice } from './SearchBarWithVoice';
import { SearchAutocomplete, SearchAutocompleteHandle } from './SearchAutocomplete';
import { toSearchURL, reformatSearchTypes, clickEvent, errorEvent, startSearchFlow, ACTIONS } from '@/util';
import type { ShabadListItem } from '@/util/shabad/get-shabad-list';

interface Writer {
  writerID: number | string;
  writerEnglish: string;
}

interface Raag {
  raagID: number | string;
  raagEnglish: string;
}

interface SearchBarValues {
  query?: string;
  [key: string]: string | undefined;
}

interface SearchBarGroupProps {
  query: string;
  type: number;
  source: string;
  writer: string;
  writers: Writer[];
  raag: string;
  raags: Raag[];
  placeholder: string;
  isShowKeyboard: boolean;
  setQueryAs: (value: string) => () => void;
  handleSearchSourceChange: (e: { target: { value: string } }) => void;
  handleSearchTypeChange: (e: { currentTarget: { value: string | number } }) => void;
  handleSearchWriterChange: (e: { target: { value: string } }) => void;
  handleSearchRaagChange: (e: { target: { value: string } }) => void;
  handleSubmit: () => void;
  handleReset: (e: React.SyntheticEvent) => void;
  history?: { push: (path: string) => void };
  autoDetectGurmukhi: boolean;
  handleAutoDetectGurmukhiToggle?: () => void;
  className?: string;
  wrapperVariant?: SearchBarProps['wrapperVariant'];
  enableFilters?: boolean;
  /** When true, render no filter UI at all — neither the toggle
   *  button nor the filter row. Use on surfaces (e.g. the global
   *  header on non-shabad pages) where filters would be noise. */
  hideFilters?: boolean;
  isShowFullResults?: boolean;
  onSuggestionSelect?: (suggestion: ShabadListItem) => void;
  disableDropdown?: boolean;
  preventNavigation?: boolean;
  density?: SearchBarProps['density'];
  variant?: SearchBarProps['variant'];
}

const SearchBarGroup: React.FC<SearchBarGroupProps> = ({
  query,
  type,
  source,
  writer,
  writers,
  raag,
  raags,
  placeholder,
  isShowKeyboard,
  setQueryAs,
  handleSearchSourceChange,
  handleSearchTypeChange,
  handleSearchWriterChange,
  handleSearchRaagChange,
  handleSubmit,
  handleReset,
  autoDetectGurmukhi,
  handleAutoDetectGurmukhiToggle,
  className,
  wrapperVariant,
  enableFilters,
  hideFilters,
  isShowFullResults,
  onSuggestionSelect,
  disableDropdown,
  preventNavigation,
  density,
  variant,
}) => {
  const router = useRouter();
  const autocompleteRef = useRef<SearchAutocompleteHandle>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // Build the search-type options defensively: if the list can't be assembled
  // (malformed / missing TYPES), fall back to an empty list rather than throwing
  // in render. The unavailable case is reported below via errorEvent, mirroring
  // the writers/raags FILTER_LIST_UNAVAILABLE handling in SearchForm.
  const typeOptions = useMemo(() => {
    try {
      return reformatSearchTypes(TYPES).map(({ type: label, value }: { type: string; value: number }) => ({
        value: String(value),
        label,
      }));
    } catch {
      return [] as { value: string; label: string }[];
    }
  }, []);

  useEffect(() => {
    if (typeOptions.length === 0) {
      errorEvent({ action: ACTIONS.SEARCH_TYPE_LIST_UNAVAILABLE, label: 'types:empty' });
    }
  }, [typeOptions]);

  const filters = {
    type: {
      options: typeOptions,
      position: 'left' as const,
      defaultValue: String(SEARCH_TYPES.FIRST_LETTERS),
    },
    source: {
      label: 'Source',
      options: Object.entries(
        type === SEARCH_TYPES['ANG'] ? SOURCES_WITH_ANG : SOURCES
      ).map(([value, label]) => ({ value, label: label as string })),
      defaultValue: 'all',
    },
    writer: {
      label: 'Writer',
      options: writers
        ?.filter((e) =>
          source === 'G' || source === 'A'
            ? !SOURCE_WRITER_FILTER[source as keyof typeof SOURCE_WRITER_FILTER].includes(Number(e.writerID))
            : source !== 'all'
              ? SOURCE_WRITER_FILTER[source as keyof typeof SOURCE_WRITER_FILTER].includes(Number(e.writerID))
              : true
        )
        .map((w) => ({
          value: String(w.writerID),
          label: w.writerEnglish,
        })) || [],
      defaultValue: 'all',
    },
    // Raag last so it sits at the bottom of the filter list.
    raag: {
      label: 'Raag',
      options: raags
        ?.map((r) => ({
          value: String(r.raagID),
          label: r.raagEnglish,
        })) || [],
      defaultValue: 'all',
    },
  };

  const handleChange = (values: SearchBarValues) => {
    if (voiceError) setVoiceError(null);
    if (values.query !== query) {
      setQueryAs(values.query || '')();
    }
    if (values.type !== String(type)) {
      handleSearchTypeChange({
        currentTarget: { value: values.type || '' },
      });
    }
    if (values.source !== String(source)) {
      handleSearchSourceChange({
        target: { value: values.source || '' },
      });
    }
    if (values.writer !== String(writer)) {
      handleSearchWriterChange({
        target: { value: values.writer || '' },
      });
    }
    if (values.raag !== String(raag)) {
      handleSearchRaagChange({
        target: { value: values.raag || '' },
      });
    }
  };

  const handleSearch = () => {
    if (!query || !query.trim()) return;
    if (voiceError) setVoiceError(null);
    handleSubmit();
    if (!preventNavigation) {
      const q = query.trim();
      // Correlate this search with the results/clicks it produces (not in URL).
      startSearchFlow(q);
      router.push(toSearchURL({
        query: q,
        type,
        source,
        writer,
        raag,
        autoDetectGurmukhi,
      }));
    }
  };

  const handleTranscriptionResult = (result: { ascii: string; unicode: string }) => {
    setVoiceError(null);
    clickEvent({ action: ACTIONS.VOICE_INPUT_SUCCEEDED, label: result.unicode });
    const searchType = SEARCH_TYPES.FIRST_LETTERS_ANYWHERE;
    if (type !== searchType) {
      handleSearchTypeChange({
        currentTarget: { value: searchType },
      });
    }
    setQueryAs(result.unicode)();
    if (!preventNavigation) {
      const q = result.unicode.trim();
      startSearchFlow(q);
      router.push(toSearchURL({
        query: q,
        type: searchType,
        source,
        writer,
        raag,
      }));
    }
  };

  const handleTranscriptionError = (error: string) => {
    console.error('Transcription error:', error);
    setVoiceError(error);
    errorEvent({ action: ACTIONS.VOICE_INPUT_FAILED, label: error });
  };

  const typeInt = parseInt(String(type));
  const useEnglish = typeInt === SEARCH_TYPES.AUTO_DETECT
    ? !autoDetectGurmukhi
    : Boolean(PLACEHOLDERS[typeInt]?.[1]);

  return (
    <SearchBarWithVoice
      className={className}
      wrapperVariant={wrapperVariant}
      variant={variant}
      enableFilters={hideFilters ? false : enableFilters}
      density={density}
      values={{
        query,
        type: String(type),
        source: String(source),
        writer: String(writer),
        raag: String(raag),
      }}
      // hideFilters=true suppresses both the toggle and the filter
      // section entirely (chrome surfaces where filters would be
      // noise). Falsy keeps the library's normal behavior.
      filters={hideFilters ? undefined : filters}
      error={voiceError ?? undefined}
      onMicClick={() => clickEvent({ action: ACTIONS.VOICE_INPUT_STARTED, label: 'search_tab' })}
      placeholder={!useEnglish && placeholder ? unicode(placeholder) : placeholder}
      inputProps={!useEnglish && query ? { value: unicode(query) } : undefined}
      onChange={handleChange}
      onSearch={handleSearch}
      onTranscriptionResult={handleTranscriptionResult}
      onTranscriptionError={handleTranscriptionError}
      enableKeyboard={isShowKeyboard || type === SEARCH_TYPES.AUTO_DETECT}
      showMatras={type === SEARCH_TYPES.GURMUKHI_WORD}
      showLanguageToggle={type === SEARCH_TYPES.AUTO_DETECT}
      isGurmukhi={type === SEARCH_TYPES.AUTO_DETECT ? autoDetectGurmukhi : isShowKeyboard}
      onLanguageToggle={handleAutoDetectGurmukhiToggle ? () => handleAutoDetectGurmukhiToggle() : undefined}
      keyboardHelpLink="/help#keyboard"
      onReset={handleReset}
      dropdown={
        disableDropdown ? undefined : (
          <SearchAutocomplete
            ref={autocompleteRef}
            isShowFullResults={isShowFullResults}
            searchOptions={{
              type: typeInt,
              source,
              writer,
              raag,
              isGurmukhi:
                typeInt === SEARCH_TYPES.AUTO_DETECT && autoDetectGurmukhi,
            }}
            value={query}
            onSuggestionSelect={onSuggestionSelect}
          />
        )
      }
      onDropdownClose={disableDropdown ? undefined : () => autocompleteRef.current?.close()}
    />
  );
};

export default SearchBarGroup;
