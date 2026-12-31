import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useRouter } from 'next/navigation';
import { ShabadCard } from '@khalisfoundation/sikhi-ui';
import { SEARCH_TYPES } from '@/constants';
import { getShabadList, translationMap, transliterationMap } from '@/util';
import type { ShabadListItem as Suggestion } from '@/util/shabad/get-shabad-list';
import type { SearchFormRenderProps } from './SearchForm';
import SearchBarGroup from './SearchBarGroup';
import { clickEvent, ACTIONS } from '@/util/analytics';
import {
  DEFAULT_FONT_SIZE,
  DEFAULT_TRANSLATION_FONT_SIZE,
  DEFAULT_TRANSLITERATION_FONT_SIZE,
  CARD_GURBANI_FONT,
} from '@/constants';

// How long typing has to pause before the results update; the same as the
// main search bar's suggestions.
const SEARCH_DELAY_MS = 400;

/**
 * Inner component so we can use hooks inside SearchForm's render prop.
 */
export const SidePanelSearchContent: React.FC<{
  searchFormProps: SearchFormRenderProps;
  currentShabadId: string;
  currentHighlight: string;
  showFiltersDefault: boolean;
}> = ({ searchFormProps, currentShabadId, currentHighlight, showFiltersDefault }) => {
  const router = useRouter();
  const { query, type, source, writer, raag, autoDetectGurmukhi } = searchFormProps;

  const larivaar = useAppSelector((state) => state.larivaar);
  const larivaarAssist = useAppSelector((state) => state.larivaarAssist);
  const lineHeight = useAppSelector((state) => state.lineHeight);
  // Result font sizes are fixed (see displayOptions) — not driven by settings.
  const translationLanguages = useAppSelector((state) => state.translationLanguages) || [];
  const transliterationLanguages = useAppSelector((state) => state.transliterationLanguages) || [];

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  // Each bump runs one search with the current query and filters.
  const [searchToken, setSearchToken] = useState(0);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>();
  const searchNow = useCallback(() => {
    clearTimeout(searchTimer.current);
    setSearchToken((n) => n + 1);
  }, []);

  const isQueryValid = useCallback((q: string) => {
    const t = type;
    if (t === SEARCH_TYPES.ROMANIZED) return q.trim().split(' ').length >= 4;
    if (t === SEARCH_TYPES.ANG) return q.length >= 1;
    return q.length >= 2;
  }, [type]);

  // Search straight away if the panel opens with a query (from a search
  // URL), then again whenever typing or a filter change pauses. Enter and
  // the search button search at once.
  const isMount = useRef(true);
  useEffect(() => {
    if (isMount.current) {
      isMount.current = false;
      if (query && isQueryValid(query)) searchNow();
      return undefined;
    }
    clearTimeout(searchTimer.current);
    // A question is asked on submit, not looked up as it's typed.
    if (type === SEARCH_TYPES.ASK_A_QUESTION) return undefined;
    searchTimer.current = setTimeout(searchNow, SEARCH_DELAY_MS);
    return () => clearTimeout(searchTimer.current);
  }, [query, type, source, writer, raag, autoDetectGurmukhi]);

  useEffect(() => {
    if (searchToken === 0) return;

    if (!query || !isQueryValid(query)) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    getShabadList(query, {
      type: type,
      source,
      writer,
      raag,
      isGurmukhi: type === SEARCH_TYPES.AUTO_DETECT && autoDetectGurmukhi,
      livesearch: false,
    })
      .then((results: Suggestion[]) => {
        if (cancelled) return;
        setSuggestions(results);
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setSuggestions([]);
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [searchToken]);

  // Library's SearchBar manages filter visibility purely in internal
  // useState (no controlled prop). To keep the toggle button present
  // AND expand filters by default when requested, mount the bar with
  // `enableFilters=true` and click the toggle once after mount.
  const searchBarWrapperRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!showFiltersDefault) return;
    const wrapper = searchBarWrapperRef.current;
    if (!wrapper) return;
    const btn = wrapper.querySelector<HTMLButtonElement>('.sui-search-bar__filter-btn');
    if (btn && btn.getAttribute('aria-expanded') === 'false') {
      btn.click();
    }
  }, [showFiltersDefault]);

  return (
    <>
      <div ref={searchBarWrapperRef}>
        <SearchBarGroup
          {...searchFormProps}
          className="search-side-panel__search-bar"
          wrapperVariant="default"
          enableFilters
          disableDropdown
          // Stay on the shabad page and force a fresh fetch each time
          // the user submits — wrap the existing handleSubmit instead of
          // adding a parallel callback.
          preventNavigation
          handleSubmit={() => {
            searchFormProps.handleSubmit?.();
            searchNow();
          }}
        />
      </div>
      <div className="search-side-panel__results">
        {isLoading && <p className="search-side-panel__loading">Searching...</p>}
        {!isLoading && suggestions.length === 0 && query && isQueryValid(query) && (
          <p className="search-side-panel__empty">No results found.</p>
        )}
        {suggestions.map((s) => (
          <ShabadCard
            key={s.verseId}
            text={{ unicode: s.verse, gurmukhi: s.pankti }}
            transliterations={transliterationLanguages
              .map((lang: string) => {
                try {
                  const text = transliterationMap[lang]?.(s.raw);
                  return text ? { language: lang, text } : null;
                } catch { return null; }
              })
              .filter(Boolean)}
            translations={translationLanguages
              .map((lang: string) => {
                try {
                  const result = translationMap[lang]?.(s.raw);
                  if (!result) return null;
                  if (lang === 'punjabi' && typeof result !== 'string') return { language: lang, text: { unicode: result.unicode, gurmukhi: result.gurmukhi } };
                  return { language: lang, text: String(result) };
                } catch { return null; }
              })
              .filter(Boolean)}
            source={s.sourceName || ''}
            ang={s.ang || ''}
            writer={s.writerName || ''}
            isActive={String(s.shabadId) === currentShabadId && String(s.verseId) === currentHighlight}
            onClick={() => { clickEvent({ action: ACTIONS.SIDE_PANEL_RESULT_CLICKED, label: `shabad:${s.shabadId}` }); router.push(s.url); }}
            style={{ cursor: 'pointer' }}
            displayOptions={{
              // Force Unicode text — cards render in Baloo Paaji (a Unicode font),
              // which can't display the ASCII-mapped non-Unicode gurmukhi.
              unicode: true,
              larivaar,
              larivaarAssist,
              // Library reads these as em multipliers. Fixed to the defaults so
              // panel results aren't affected by the reading-view font settings.
              fontSize: DEFAULT_FONT_SIZE / 16,
              // Fixed Baloo Paaji (Unicode) font — independent of the setting.
              fontFamily: CARD_GURBANI_FONT,
              lineHeight,
              translationFontSize: DEFAULT_TRANSLATION_FONT_SIZE / 16,
              transliterationFontSize: DEFAULT_TRANSLITERATION_FONT_SIZE / 16,
            }}
          />
        ))}
      </div>
    </>
  );
};
