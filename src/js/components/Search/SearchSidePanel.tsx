import type { AiTranslationEntry, AiTranslationsResponse } from '@/types/ai-translations';
import type { GurbaniVerse, ShabadInfo } from '@/types/shabad';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useSelector, useDispatch } from 'react-redux';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { ROUTES } from '@/routes';
import { ShabadCard, UnicodeText, useScrollLock, useMediaQuery, PrimaryButton, Icon, cn } from '@khalisfoundation/sikhi-ui';
import { setSearchTabIndex, setKhalisAiLayout } from '@/features/search/searchSlice';
import { setSearchPanelOpen } from '@/features/actions';
import { SEARCH_TYPES } from '@/constants';
import { KHALIS_AI_DISCLAIMER } from '@/constants/khalis-ai';
import { getShabadId, getShabadList, translationMap, transliterationMap } from '@/util';
import { AskKhalisAI } from './AskKhalisAI';
import { KhalisAiEmptyTurn } from './KhalisAiEmptyTurn';
import { KhalisAiSupportNotice } from './KhalisAiSupportNotice';
import { KhalisAiExplainProgress } from '@/components/KhalisAiExplainProgress';
import { KhalisAiThinking } from '@/components/KhalisAiThinking';
import type { ShabadListItem as Suggestion } from '@/util/shabad/get-shabad-list';
import SearchForm, { type SearchFormRenderProps } from './SearchForm';
import SearchBarGroup from './SearchBarGroup';
import { useShabadContext } from '@/hooks';
import {
  type ConversationTurn,
  explainCommand,
  isExplainTurn,
  isFindTurn,
} from '@/hooks/use-khalis-ai-turn';
import type { FoundShabad } from '@/util/find-api';
import { clickEvent, ACTIONS } from '@/util/analytics';
import {
  DEFAULT_SEARCH_SOURCE,
  DEFAULT_SEARCH_TYPE,
  DEFAULT_SEARCH_WRITER,
  DEFAULT_SEARCH_RAAG,
  DEFAULT_FONT_SIZE,
  DEFAULT_TRANSLATION_FONT_SIZE,
  DEFAULT_TRANSLITERATION_FONT_SIZE,
  CARD_GURBANI_FONT,
  AI_RELATED_GURBANI_FONT_SIZE,
  AI_RELATED_TRANSLATION_FONT_SIZE,
} from '@/constants';
import { ShabadExplainPreview } from '@/components/ShabadExplain/ShabadExplainPreview';
import { inlineMarkdown } from '@/util/inline-markdown';
import { turnAnnouncement } from '@/util/ai-turn-notice';
import { ExplainShabadChip } from './ExplainShabadChip';
import { KhalisAiFeedback } from './KhalisAiFeedback';
import { KhalisAiRateLimitNotice } from './KhalisAiRateLimitNotice';

// How long typing has to pause before the results update; the same as the
// main search bar's suggestions.
const SEARCH_DELAY_MS = 400;

interface SearchSidePanelProps {
  defaultQuery?: string;
}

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

/**
 * One shabad's first line + source + Ang + translation, hydrated by its banidb
 * ShabadID. Backs the related-shabads list.
 */
interface VerseDetail {
  verseId: string;
  shabadId: string;
  verse?: { unicode: string; gurmukhi: string };
  translation?: { en?: { bdb?: string } };
  source?: { english?: string };
  pageNo?: string;
  writer?: { english?: string };
  raag?: { unicode?: string; english?: string };
}

function useAIShabadDetail(
  shabadId: string | null,
  preferVerseId: string | null = null,
): VerseDetail | null {
  const [detail, setDetail] = useState<VerseDetail | null>(null);
  useEffect(() => {
    if (!shabadId) {
      setDetail(null);
      return undefined;
    }
    let cancelled = false;
    fetch(`${process.env.API_URL}shabads/${shabadId}`)
      .then((r) => r.json())
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .then((d: any) => {
        if (cancelled) return;
        // Show the answer verse the AI used when known, else the first verse.
        const verses = d?.verses ?? [];
        const line =
          (preferVerseId &&
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            verses.find((v: any) => String(v.verseId) === preferVerseId)) ||
          verses[0];
        setDetail(
          line
            ? {
              verseId: String(line.verseId ?? ''),
              shabadId,
              verse: {
                unicode: line.verse?.unicode || '',
                gurmukhi: line.verse?.gurmukhi || '',
              },
              translation: { en: { bdb: line.translation?.en?.bdb || '' } },
              source: d.shabadInfo?.source,
              pageNo: line.pageNo,
              writer: d.shabadInfo?.writer,
              raag: d.shabadInfo?.raag,
            }
            : null,
        );
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      });
    return () => {
      cancelled = true;
    };
  }, [shabadId, preferVerseId]);
  return detail;
}

/**
 * Every line of one shabad, plus the writer / Ang that identify it. Powers the
 * answer message's shabad column (the AI's answer sits beside the full shabad
 * it was grounded in, rather than beside its first line alone).
 */
interface ShabadLine {
  verseId: string;
  unicode: string;
  pageNo: string;
}

interface ShabadFull {
  lines: ShabadLine[];
  writer: string;
  ang: string;
}

function useAIShabadFull(shabadId: string | null, groundedVerseId: string | null): ShabadFull | null {
  const [shabad, setShabad] = useState<ShabadFull | null>(null);
  useEffect(() => {
    if (!shabadId) {
      setShabad(null);
      return undefined;
    }
    let cancelled = false;
    fetch(`${process.env.API_URL}shabads/${shabadId}`)
      .then((r) => r.json())
      .then((d: { verses?: GurbaniVerse[]; shabadInfo?: ShabadInfo }) => {
        if (cancelled) return;
        const lines: ShabadLine[] = (d?.verses ?? []).map((v) => ({
          verseId: String(v.verseId ?? ''),
          unicode: v.verse?.unicode || v.verse?.gurmukhi || '',
          pageNo: String(v.pageNo ?? ''),
        }));
        // The heading cites the Ang the answer verse sits on; shabads can span
        // two Angs, so fall back to the shabad's first line.
        const grounded = groundedVerseId
          ? lines.find((line) => line.verseId === groundedVerseId)
          : undefined;
        setShabad({
          lines,
          writer: d?.shabadInfo?.writer?.english || '',
          ang: (grounded ?? lines[0])?.pageNo || '',
        });
      })
      .catch(() => {
        if (!cancelled) setShabad(null);
      });
    return () => {
      cancelled = true;
    };
  }, [shabadId, groundedVerseId]);
  return shabad;
}

// How many lines the small-screen shabad block previews around the answer verse.
const SHABAD_PREVIEW_LINES = 5;

/**
 * Scroll the reading pane to the verse the AI answer is grounded in, after a
 * layout change has revealed it (the split view, or closing the panel on a
 * small screen). Baani scrolls to its own highlight, but only when the
 * highlight itself changes — becoming visible isn't a change, so nothing fires
 * without this. Lands the verse in the middle of the viewport rather than under
 * the header, so the lines around it read as context.
 */
function scrollToHighlightedVerse(): void {
  // Two frames: the first commits and paints the layout change — until then the
  // reading pane is display:none (desktop) or covered (small), and the verse
  // has no measurable position.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const verse = document.querySelector('.sui-gurbani-active-verse');
      if (!verse) return;
      const { top, height } = verse.getBoundingClientRect();
      // Centre it: a verse taller than the viewport still starts at the top.
      const offset = Math.max(0, (window.innerHeight - height) / 2);
      window.scrollTo({
        top: Math.max(0, window.scrollY + top - offset),
        behavior: 'smooth',
      });
    });
  });
}

/**
 * Opens a shabad in the reading pane, its verse highlighted. The URL gets `id`,
 * the verse as `highlight` and `type=ask`: BaaniPageLayout resets the panel on
 * every URL change and keeps it open only for an ask URL, so without `type`
 * the chat would close under the reader (a shabad page opened from the rail
 * carries none). On the shabad page the URL is amended in place, keeping the
 * chat params; from any other page it navigates there.
 *
 * `closePanel` is for small screens, where the panel covers the reading pane:
 * it closes the panel to reveal the shabad, then scrolls to the verse.
 */
function useOpenInReadingPane() {
  const dispatch = useDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { shabadData } = useShabadContext();
  const isPanelOpen = useSelector((state: { isSearchPanelOpen: boolean }) => state.isSearchPanelOpen);
  // When the URL changes the close has to wait for the change to land: the
  // layout's effect re-opens the panel on the ask URL, and runs after this
  // component's effects, so the close is queued behind that flush.
  const closePanelOnParamsRef = useRef<string | null>(null);
  useEffect(() => {
    const pending = closePanelOnParamsRef.current;
    if (pending === null) return;
    closePanelOnParamsRef.current = null;
    if (pending !== searchParams.toString()) return;
    queueMicrotask(() => dispatch(setSearchPanelOpen(false)));
  }, [searchParams, dispatch]);
  // The shabad to scroll to once the panel is closed and the pane has loaded
  // it, in whichever order those land. Baani scrolls to its own highlight, but
  // behind the open panel the page is scroll-locked, and closing it restores
  // the old offset — so the scroll is done here, after the close.
  const scrollOnCloseRef = useRef<string | null>(null);
  useEffect(() => {
    const target = scrollOnCloseRef.current;
    if (target === null || isPanelOpen) return;
    if (!shabadData?.info || String(getShabadId(shabadData.info)) !== target) return;
    scrollOnCloseRef.current = null;
    scrollToHighlightedVerse();
  }, [isPanelOpen, shabadData]);

  return (
    shabadId: string | null,
    verseId: string | null,
    { closePanel = false }: { closePanel?: boolean } = {},
  ) => {
    if (!shabadId) {
      if (closePanel) dispatch(setSearchPanelOpen(false));
      scrollToHighlightedVerse();
      return;
    }
    const onShabadPage = pathname === ROUTES.SHABAD;
    const params = new URLSearchParams(onShabadPage ? searchParams.toString() : '');
    params.set('type', String(SEARCH_TYPES.ASK_A_QUESTION));
    params.set('id', shabadId);
    if (verseId) params.set('highlight', verseId);
    else params.delete('highlight');
    const next = params.toString();
    const sameShabad = onShabadPage && searchParams.get('id') === shabadId;
    scrollOnCloseRef.current = closePanel ? shabadId : null;
    if (next !== searchParams.toString()) {
      if (closePanel) closePanelOnParamsRef.current = next;
      const url = `${ROUTES.SHABAD}?${next}`;
      if (onShabadPage) router.replace(url, { scroll: false });
      else router.push(url);
    } else if (closePanel) {
      dispatch(setSearchPanelOpen(false));
    }
    // With the panel staying open (the split layout), the same shabad doesn't
    // remount, so nothing else scrolls it; a different one Baani scrolls itself.
    if (sameShabad && !closePanel) scrollToHighlightedVerse();
  };
}

/**
 * A short run of lines centred on the answer verse — what the small-screen
 * layout shows in place of the scrollable full shabad. Falls back to the top of
 * the shabad when the answer verse isn't among the lines.
 */
function previewLines(lines: ShabadLine[], groundedVerseId: string | null): ShabadLine[] {
  if (lines.length <= SHABAD_PREVIEW_LINES) return lines;
  const index = groundedVerseId
    ? lines.findIndex((line) => line.verseId === groundedVerseId)
    : -1;
  if (index < 0) return lines.slice(0, SHABAD_PREVIEW_LINES);
  const half = Math.floor(SHABAD_PREVIEW_LINES / 2);
  const start = Math.min(Math.max(0, index - half), lines.length - SHABAD_PREVIEW_LINES);
  return lines.slice(start, start + SHABAD_PREVIEW_LINES);
}

/**
 * "According to Guru Amardas Ji's shabad on Ang 113:" — the attribution that
 * opens the answer, degrading gracefully when the writer or Ang is unknown.
 */
function groundingHeading(writer: string, ang: string): string {
  const whose = writer ? `${writer}'s shabad` : 'the shabad';
  return `According to ${whose}${ang ? ` on Ang ${ang}` : ''}:`;
}

/**
 * Prof Sahib Singh's full English translation for one verse, from the same
 * /api/ai-translations service the reading pane uses. Its `pss` entries are the
 * full translation (`pss-padarth` is the word-by-word pad arth, and
 * `pss_simple` the short version) — see ShabadContent's merge. Null while it
 * loads and whenever the service has nothing for the verse, so callers can fall
 * back to the default translation.
 */
function useProfSahibSinghTranslation(verseId: string | null): string | null {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (!verseId) {
      setText(null);
      return undefined;
    }
    let cancelled = false;
    fetch('/api/ai-translations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // bani_type: "shabad" — these are always Gurbani shabads, never a
      // Sundar Gutka baani.
      body: JSON.stringify({ verse_id: [verseId], bani_type: 'shabad' }),
    })
      .then((r) => r.json())
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .then((data: AiTranslationsResponse) => {
        if (cancelled) return;
        const entries = data?.verses?.[verseId];
        if (!Array.isArray(entries)) {
          setText(null);
          return;
        }
        const full = entries
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .filter((entry: AiTranslationEntry) => entry?.type === 'pss' && entry.translation_text)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((entry: AiTranslationEntry) => entry.translation_text)
          .join(' ')
          .trim();
        setText(full || null);
      })
      .catch(() => {
        if (!cancelled) setText(null);
      });
    return () => {
      cancelled = true;
    };
  }, [verseId]);
  return text;
}

/**
 * A related shabad rendered as a compact card — the same <ShabadCard> the
 * search results use — showing the verse the search matched, its source, Ang
 * and writer, with Prof Sahib Singh's full English translation (the shabad
 * API's default translation stands in until, or unless, that one resolves).
 * Clicking re-grounds this turn's answer in it (rather than navigating away):
 * the answer regenerates and the reading pane follows the new selected shabad.
 */
const AIShabadCard: React.FC<{
  shabadId: string;
  turnLocalId: string;
  preferVerseId?: string;
  /** In place of re-grounding the turn in this shabad (a /find result opens it instead). */
  onOpen?: () => void;
  /** Shown under the card, only once the card itself has loaded. */
  footer?: React.ReactNode;
}> = ({ shabadId, turnLocalId, preferVerseId, onOpen, footer }) => {
  const { regenerateForShabad } = useShabadContext();
  const larivaar = useAppSelector((state) => state.larivaar);
  const larivaarAssist = useAppSelector((state) => state.larivaarAssist);
  const lineHeight = useAppSelector((state) => state.lineHeight);
  // Show the verse the AI actually matched, not the shabad's first line
  // (preferVerseId comes from the turn's relatedVerseIds).
  const verse = useAIShabadDetail(shabadId, preferVerseId ?? null);
  const profSahibSingh = useProfSahibSinghTranslation(verse?.verseId || null);
  if (!verse) return null;
  return (
    <>
      <ShabadCard
        text={{ unicode: verse.verse?.unicode || '', gurmukhi: verse.verse?.gurmukhi || '' }}
        translations={[{
          language: 'english',
          text: profSahibSingh || verse.translation?.en?.bdb || '',
        }]}
        source={verse.source?.english || ''}
        ang={verse.pageNo || ''}
        writer={verse.writer?.english || ''}
        onClick={() => {
          if (onOpen) {
            onOpen();
            return;
          }
          clickEvent({ action: ACTIONS.SIDE_PANEL_AI_RESULT_CLICKED, label: `shabad:${shabadId}` });
          regenerateForShabad(turnLocalId, shabadId);
        }}
        style={{ cursor: 'pointer' }}
        displayOptions={{
          // Force Unicode text — cards render in Baloo Paaji (a Unicode font),
          // which can't display the ASCII-mapped non-Unicode gurmukhi.
          unicode: true,
          larivaar,
          larivaarAssist,
          // Compact sizes — smaller than the full-size result cards, and
          // independent of the reading-view font settings.
          fontSize: AI_RELATED_GURBANI_FONT_SIZE / 16,
          // Fixed Baloo Paaji (Unicode) font — independent of the setting.
          fontFamily: CARD_GURBANI_FONT,
          lineHeight,
          translationFontSize: AI_RELATED_TRANSLATION_FONT_SIZE / 16,
          transliterationFontSize: DEFAULT_TRANSLITERATION_FONT_SIZE / 16,
        }}
      />
      {footer}
    </>
  );
};

/**
 * The AI answer card: the grounded attribution + answer text on one side, the
 * full shabad it was grounded in on the other, with the answer verse
 * highlighted in place.
 */
const AIAnswerCard: React.FC<{ turn: ConversationTurn }> = ({ turn }) => {
  // Every verse the backend highlighted is marked in the card's Shabad; the
  // first one anchors the scroll, the Ang heading, the small-screen preview,
  // and the full-screen reading pane's single highlight.
  // `?? []` guards turns persisted before this field existed (loadStoredTurns
  // only normalizes `thinking`), which would otherwise crash the card on render.
  const groundedVerseIds = new Set((turn.groundedVerseIds ?? []).map(String));
  const groundedVerseId = turn.groundedVerseId != null ? String(turn.groundedVerseId) : null;
  const isGrounded = (verseId: string) => groundedVerseIds.has(verseId);
  const shabad = useAIShabadFull(turn.answer ? turn.selectedShabadId : null, groundedVerseId);
  // Bring the answer verse into view once the shabad lands — it is often well
  // down a long shabad, and the column only shows ~420px of it. Scrolled by
  // offset rather than scrollIntoView, which would also scroll the conversation
  // (and the page) to reach it.
  const shabadRef = useRef<HTMLDivElement | null>(null);
  const groundedRef = useRef<HTMLParagraphElement | null>(null);
  // The expand control swaps the chat between the full-width takeover and the
  // split layout (chat on the left, the Shabad open on the right).
  const dispatch = useDispatch();
  const isFullWidth =
    useAppSelector((state) => state.search?.khalisAiLayout ?? 'full') === 'full';
  // Below the desktop breakpoint there is no room to put the shabad beside the
  // answer, and no split layout to expand into: the shabad gets its own block
  // previewing a few lines, and its control closes the panel to reveal the
  // whole shabad on the page underneath.
  const isSmallScreen = useMediaQuery('(max-width: 1024px)');
  // Every expand control opens THIS turn's shabad in the reading pane — not
  // whatever the pane happens to show (the newest turn's, or the page the
  // panel was opened on).
  const openShabad = useOpenInReadingPane();
  const openInReadingPane = ({ closePanel = false } = {}) =>
    openShabad(turn.selectedShabadId, groundedVerseId, { closePanel });
  useEffect(() => {
    const column = shabadRef.current;
    const line = groundedRef.current;
    if (!column || !line) return;
    column.scrollTop = Math.max(
      0,
      line.offsetTop - column.clientHeight / 2 + line.offsetHeight / 2,
    );
  }, [shabad, groundedVerseId, isFullWidth, isSmallScreen]);
  if (!turn.answer && !turn.message) return null;
  const lines = shabad?.lines ?? [];
  return (
    <>
      {/* Small screens: the shabad rides in a block of its own above the
        answer, previewing a few lines around the answer verse. Its control
        closes the chat, leaving the whole shabad on the page behind it. */}
      {turn.answer && isSmallScreen && lines.length > 0 && (
        <div className="ai-answer-card ai-answer-card--shabad">
          <PrimaryButton
            className="ai-answer-card__expand"
            variant="ghost"
            mode="icon"
            size="sm"
            aria-label="Open the full Shabad"
            title="Open the full Shabad"
            onClick={() => {
              clickEvent({ action: ACTIONS.SIDE_PANEL_CLOSED, label: 'khalis-ai:open-shabad' });
              openInReadingPane({ closePanel: true });
            }}
          >
            <Icon name="maximize" />
          </PrimaryButton>
          <div className="ai-answer-card__preview">
            {previewLines(lines, groundedVerseId).map((line) => (
              <p
                key={line.verseId}
                className={cn(
                  'ai-answer-card__line',
                  isGrounded(line.verseId) && 'ai-answer-card__line--grounded',
                )}
              >
                <UnicodeText>{line.unicode}</UnicodeText>
              </p>
            ))}
          </div>
        </div>
      )}
      <div className="ai-answer-card">
        {/* Opens this turn's Shabad in the reading pane beside the chat — from
          the full-width chat that also switches to the split layout. Small
          screens carry theirs on the shabad block above instead. */}
        {turn.answer && !isSmallScreen && (
          <PrimaryButton
            className="ai-answer-card__expand"
            variant="ghost"
            mode="icon"
            size="sm"
            aria-label="Open this Shabad beside the chat"
            title="Open this Shabad beside the chat"
            onClick={() => {
              clickEvent({
                action: ACTIONS.SIDE_PANEL_TAB_CHANGED,
                label: isFullWidth ? 'khalis-ai-layout:split' : `khalis-ai:open-shabad:${turn.selectedShabadId}`,
              });
              if (isFullWidth) dispatch(setKhalisAiLayout('split'));
              openInReadingPane();
            }}
          >
            <Icon name="maximize" />
          </PrimaryButton>
        )}
        <div className="ai-answer-card__body">
          {/* The grounded shabad, first so it reads before the answer drawn
            from it: beside the answer in the full-width chat, stacked above
            it in the split layout's narrow panel (the reading pane beside the
            chat shows the whole Shabad, but the highlighted verses should
            still sit with the answer). Small screens carry their own
            preview block above the card instead. */}
          {turn.answer && !isSmallScreen && lines.length > 0 && (
            <div className="ai-answer-card__shabad" ref={shabadRef}>
              {lines.map((line) => (
                <p
                  key={line.verseId}
                  ref={line.verseId === groundedVerseId ? groundedRef : undefined}
                  className={cn(
                    'ai-answer-card__line',
                    isGrounded(line.verseId) && 'ai-answer-card__line--grounded',
                  )}
                >
                  <UnicodeText>{line.unicode}</UnicodeText>
                </p>
              ))}
            </div>
          )}
          <div className="ai-answer-card__text">
            {turn.answer && shabad && (
              <p className="ai-answer-card__heading">
                {groundingHeading(shabad.writer, shabad.ang)}
              </p>
            )}
            {/* The answer is model-written, so it can carry inline emphasis;
              `turn.message` is our own copy and passes through unchanged. */}
            <p className="ai-answer-card__answer">
              {turn.answer ? inlineMarkdown(turn.answer) : turn.message}
            </p>
          </div>
        </div>
      </div>
    </>
  );
};

/**
 * Under an answer: a way into the whole Shabad it was drawn from, as an
 * explain turn (`/explain <shabadId>`) appended to the thread. Hidden while
 * a turn is generating, as the composer is.
 */
const AITurnExplain: React.FC<{ turn: ConversationTurn; busy: boolean }> = ({ turn, busy }) => {
  const { explainShabad } = useShabadContext();
  const shabadId = Number(turn.selectedShabadId);
  if (busy || !turn.answer || !Number.isSafeInteger(shabadId) || shabadId <= 0) return null;

  return (
    <div className="khalis-ai-chat__explain">
      <PrimaryButton
        variant="outline"
        size="sm"
        shape="circle"
        type="button"
        className="khalis-ai-chat__command"
        leftIcon={<Icon name="sparkles" className="sui-icon--sm" />}
        onClick={() => {
          clickEvent({ action: ACTIONS.EXPLAIN_SHABAD_CLICKED, label: `answer:${shabadId}` });
          explainShabad(shabadId);
        }}
      >
        Go deeper into this Shabad
      </PrimaryButton>
    </div>
  );
};

/**
 * The answer to a `/find <description>` turn: the Shabads the description
 * matched, best first, each opening in the reading pane, with a way to explain
 * it. Rendered from BaniDB by id, so nothing here is written by the model.
 */
const FindResults: React.FC<{ turn: ConversationTurn; found: FoundShabad[]; busy: boolean }> = ({
  turn,
  found,
  busy,
}) => {
  const { askFollowUp, answerInstead } = useShabadContext();
  const dispatch = useDispatch();
  const openShabad = useOpenInReadingPane();
  // Small screens: the chat covers the reading pane, so it closes to reveal
  // the shabad. Desktop: the full-width chat hides the reading pane, so it
  // moves to the split layout (both as the answer card's expand control does).
  const isSmallScreen = useMediaQuery('(max-width: 1024px)');
  const open = ({ shabadId, verseId }: FoundShabad, rank: number) => {
    clickEvent({ action: ACTIONS.FIND_RESULT_CLICKED, label: `shabad:${shabadId}:rank:${rank}` });
    if (!isSmallScreen) dispatch(setKhalisAiLayout('split'));
    openShabad(shabadId, verseId, { closePanel: isSmallScreen });
  };
  const explain = (shabadId: string) => (
    <div className="khalis-ai-chat__explain">
      <PrimaryButton
        variant="outline"
        size="sm"
        shape="circle"
        type="button"
        className="khalis-ai-chat__command"
        leftIcon={<Icon name="sparkles" className="sui-icon--sm" />}
        onClick={() => {
          clickEvent({ action: ACTIONS.FIND_RESULT_EXPLAIN_CLICKED, label: `shabad:${shabadId}` });
          askFollowUp(explainCommand(shabadId));
        }}
      >
        Explain this Shabad
      </PrimaryButton>
    </div>
  );
  return (
    <>
      {/* A question about the Shabad ("what raag is … in") is answered here,
          so the note that it was taken as a search doesn't apply. */}
      {turn.routedToFind && !turn.findAnswer && (
        // The message read as a search, not a question: say so, and let the
        // reader have it answered instead.
        <div className="khalis-ai-chat__routed-find">
          <p>Khalis AI took this as a search for a Shabad, so it found matching Shabads instead of writing an answer.</p>
          <PrimaryButton
            variant="outline"
            size="sm"
            shape="circle"
            type="button"
            disabled={busy}
            onClick={() => {
              clickEvent({ action: ACTIONS.FIND_ANSWER_INSTEAD_CLICKED, label: `turn:${turn.id}` });
              answerInstead(turn.id);
            }}
          >
            Write an answer instead
          </PrimaryButton>
        </div>
      )}
      {turn.findAnswer && <p className="khalis-ai-chat__find-answer">{turn.findAnswer}</p>}
      <p className="search-side-panel__other-answers">
        {/* After an answer the card is where to read the whole Shabad. */}
        {turn.findAnswer && found.length === 1
          ? 'Read the full Shabad:'
          : found.length === 1
            ? 'The Shabad that matches:'
            : 'Shabads that match, best first:'}
      </p>
      <div className="khalis-ai-chat__related">
        {found.map((result, index) => (
          <div key={result.shabadId} className="khalis-ai-chat__found">
            <AIShabadCard
              shabadId={result.shabadId}
              turnLocalId={turn.id}
              preferVerseId={result.verseId ?? undefined}
              onOpen={() => open(result, index + 1)}
              footer={busy ? null : explain(result.shabadId)}
            />
          </div>
        ))}
      </div>
    </>
  );
};

const AITurnRelated: React.FC<{ turn: ConversationTurn }> = ({ turn }) => {
  // relatedShabadIds already excludes the selected shabad; `?? []` also guards
  // turns persisted before this field existed (same as groundedVerseIds above).
  const ids = (turn.relatedShabadIds ?? []).filter((id) => id !== turn.selectedShabadId);
  if (ids.length === 0) return null;
  return (
    <>
      <p className="search-side-panel__other-answers">Other Shabads that answer:</p>
      <div className="khalis-ai-chat__related">
        {ids.map((id) => (
          <AIShabadCard
            key={id}
            shabadId={id}
            turnLocalId={turn.id}
            preferVerseId={turn.relatedVerseIds?.[id]}
          />
        ))}
      </div>
    </>
  );
};

const AITurn: React.FC<{ turn: ConversationTurn; busy: boolean }> = ({ turn, busy }) => {
  // A turn that ended without an answer: no match, refused, or an error.
  const isTerminalEmpty =
    turn.status === 'no_match' || turn.status === 'refused' || turn.status === 'error';

  return (
    <div className="khalis-ai-chat__turn">
      <div className="khalis-ai-chat__message khalis-ai-chat__message--user">
        {/* An explain turn for the shabad open on the page reads by its verse
            rather than its numeric id. */}
        {turn.explainVerse ? (
          <>
            /explain <UnicodeText>{turn.explainVerse}</UnicodeText>
          </>
        ) : (
          turn.question
        )}
      </div>
      <div className="khalis-ai-chat__message khalis-ai-chat__message--assistant">
        {/* The turn's status while it streams (bouncing dots and the current
            stage, with the trail growing a step at a time behind it) and,
            once the answer lands, the collapsed record of how it was reached.
            Outside the status branch below so it stays put across that
            change. An explain turn answers from its own endpoint and streams
            no progress, so while it runs its status is paced on the client
            instead, and nothing is kept once the explanation lands. */}
        {isExplainTurn(turn) ? (
          turn.status === 'loading' && <KhalisAiExplainProgress />
        ) : isFindTurn(turn) ? (
          turn.status === 'loading' && <KhalisAiExplainProgress label="Searching Gurbani…" />
        ) : (
          <KhalisAiThinking steps={turn.thinking} running={turn.status === 'loading'} />
        )}
        {/* Crisis support arrives before the answer and stays with the turn;
            it goes first so it is read before anything else. */}
        {turn.supportResources && <KhalisAiSupportNotice support={turn.supportResources} />}
        {turn.status === 'loading' ? null : turn.status === 'rate_limited' ? (
          <KhalisAiRateLimitNotice quota={turn.quota} />
        ) : turn.explanation ? (
          // A `/explain <shabadId>` turn — the explanation's summary with a
          // link to the full article, rather than a grounded answer: no answer
          // card and no related shabads. `selectedShabadId` is the shabad
          // explained (runExplain sets it), which the article route needs.
          <ShabadExplainPreview
            shabadId={turn.selectedShabadId ?? ''}
            explanation={turn.explanation}
          />
        ) : turn.foundShabads?.length ? (
          <FindResults turn={turn} found={turn.foundShabads} busy={busy} />
        ) : isTerminalEmpty ? (
          <KhalisAiEmptyTurn turn={turn} />
        ) : (
          <>
            <AIAnswerCard turn={turn} />
            {/* Under the answer: a way deeper into its Shabad on the left, and
                the thumbs on the right. */}
            <div className="khalis-ai-chat__answer-tools">
              <AITurnExplain turn={turn} busy={busy} />
              <KhalisAiFeedback turn={turn} />
            </div>
            <AITurnRelated turn={turn} />
          </>
        )}
      </div>
    </div>
  );
};

const SearchSidePanel: React.FC<SearchSidePanelProps> = ({ defaultQuery }) => {
  const isOpen = useSelector((state: { isSearchPanelOpen: boolean }) => state.isSearchPanelOpen);
  const searchTabIndex = useAppSelector((state) => state.search?.searchTabIndex ?? 0);
  const requestFiltersOpenInPanel = useAppSelector(
    (state) => state.search?.requestFiltersOpenInPanel ?? false,
  );
  const searchParams = useSearchParams();
  const currentShabadId = searchParams.get('id') || '';
  const currentHighlight = searchParams.get('highlight') || '';
  const urlType = searchParams.get('type') || '';
  const urlQuery = searchParams.get('q') || '';
  const urlSource = searchParams.get('source') || 'all';
  const isAISearch = parseInt(urlType, 10) === SEARCH_TYPES.ASK_A_QUESTION;
  const dispatch = useDispatch();
  const router = useRouter();
  // On tablet/mobile the panel is a full-screen overlay (see SCSS @include
  // tablet, max-width 1024px) — lock the page scroll behind it while it's open.
  const isOverlay = useMediaQuery('(max-width: 1024px)');
  useScrollLock(isOpen && isOverlay);

  // The Khalis AI chat thread + the follow-up asker, shared via context with the
  // shabad page (which seeds the first turn from the URL question).
  const { conversation, askFollowUp, resetConversation } = useShabadContext();
  // Keep the newest turn in view as the thread grows / streams.
  const conversationRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = conversationRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [conversation]);

  const handleClearChat = useCallback(() => {
    clickEvent({ action: ACTIONS.ASK_CLEAR_CHAT, label: `turns:${conversation.length}` });
    resetConversation();
    // The URL changes only when the page is showing the chat's own answer —
    // Ask mode with a question, where the shabad on the page is the one the
    // chat chose. A shabad the reader came to themselves (the panel opened
    // from the rail) stays put: clearing the chat must not navigate away from
    // it, and the shabad page bounces a bare /shabad to a random one.
    if (!isAISearch || !urlQuery) return;
    // Clear the question params through the Next router (not window.history) so
    // useSearchParams — and the shabad page's `props.q` — reliably update to
    // empty. A raw history.replaceState leaves `props.q` stale, which can
    // re-fire the page's seed effect and re-ask the last question (costing
    // tokens). `type` is kept so we stay in Ask-Khalis-AI mode with an empty chat.
    const params = new URLSearchParams(searchParams.toString());
    params.delete('q');
    params.delete('id');
    params.delete('highlight');
    const qs = params.toString();
    router.replace(qs ? `${ROUTES.SHABAD}?${qs}` : ROUTES.SHABAD, { scroll: false });
  }, [conversation.length, resetConversation, router, searchParams, isAISearch, urlQuery]);

  // Auto-switch to AI tab when coming from AI search
  useEffect(() => {
    if (isAISearch && urlQuery) {
      dispatch(setSearchTabIndex(1));
    }
  }, [isAISearch, urlQuery, dispatch]);

  const tabModifier = searchTabIndex === 1 ? 'search-side-panel--ai' : 'search-side-panel--search';
  const isGenerating = conversation.some((turn) => turn.status === 'loading');

  return (
    <aside className={`search-side-panel ${tabModifier} ${isOpen ? 'search-side-panel--open' : ''}`}>

      <PrimaryButton
        className="search-side-panel__close"
        variant="secondary"
        shape="circle"
        mode="icon"
        size="sm"
        aria-label="Close panel"
        onClick={() => { clickEvent({ action: ACTIONS.SIDE_PANEL_CLOSED, label: `tab:${searchTabIndex === 1 ? 'khalis-ai' : 'search'}` }); dispatch(setSearchPanelOpen(false)); }}
      >
        <Icon name="panel-left-close" size={18} />
      </PrimaryButton>

      <div className="search-side-panel__clip">
        <div className="search-side-panel__inner">
          <div className="search-side-panel__tab-panel">
            {searchTabIndex === 1 ? (
              <div className="khalis-ai-chat">
                {/* Screen readers hear when a turn settles; the thread itself
                    isn't a live region, or a streaming answer would be read
                    out piece by piece. */}
                <p className="sr-only" role="status" aria-live="polite" data-testid="khalis-ai-announcement">
                  {turnAnnouncement(conversation[conversation.length - 1])}
                </p>
                <div className="khalis-ai-chat__conversation" ref={conversationRef}>
                  {conversation.length === 0 ? (
                    <div className="khalis-ai-chat__empty">
                      <Icon name="question-circle" size={36} />
                      <p className="khalis-ai-chat__empty-title">Ask Khalis AI</p>
                      <p className="khalis-ai-chat__empty-text">
                        Ask a question and get answers from Gurbani, grounded in Shabads.
                      </p>
                    </div>
                  ) : (
                    <>
                      {conversation.map((turn) => (
                        <AITurn key={turn.id} turn={turn} busy={isGenerating} />
                      ))}
                      {/* Hidden while a turn is still generating. */}
                      {!isGenerating && (
                        <div className="khalis-ai-chat__clear">
                          <PrimaryButton
                            variant="outline"
                            size="sm"
                            leftIcon={<Icon name="x-circle-solid" size={14} />}
                            onClick={handleClearChat}
                          >
                            Clear chat
                          </PrimaryButton>
                        </div>
                      )}
                    </>
                  )}
                </div>
                <div className="khalis-ai-chat__composer">
                  {/* Suggested commands, sitting directly above the input. */}
                  <ExplainShabadChip />
                  <AskKhalisAI
                    wrapperVariant="default"
                    defaultSource={urlSource}
                    onSubmit={askFollowUp}
                    // Footnote under the input, where a standing note belongs —
                    // above it, it sat between the command chip and the box.
                    footnote={KHALIS_AI_DISCLAIMER}

                    // Disable the composer and block sending while a turn is
                    // streaming, so a follow-up can't abort the in-flight answer.
                    busy={isGenerating}
                    // Don't auto-focus (which pops the mobile keyboard and hides
                    // the loading answer) when a question is already pending —
                    // either we arrived here from a submitted question or a turn
                    // is still generating. The reader can tap the input to ask a
                    // follow-up once they've read the answer.
                    autoFocus={
                      !((isAISearch && !!urlQuery) || isGenerating)
                    }
                    // Bumps whenever a turn's status changes (e.g. loading →
                    // answered) so the "N left today" hint refetches once the
                    // server-side consume has landed.
                    refreshSignal={conversation.map((turn) => turn.status).join('|')}
                  />
                </div>
              </div>
            ) : (
              <SearchForm
                defaultQuery={!isAISearch && defaultQuery ? defaultQuery : ''}
                defaultSource={DEFAULT_SEARCH_SOURCE}
                defaultType={DEFAULT_SEARCH_TYPE}
                defaultWriter={DEFAULT_SEARCH_WRITER}
                defaultRaag={DEFAULT_SEARCH_RAAG}
              >
                {(searchFormProps: SearchFormRenderProps) => (
                  <SidePanelSearchContent
                    searchFormProps={searchFormProps}
                    currentShabadId={currentShabadId}
                    currentHighlight={currentHighlight}
                    showFiltersDefault={requestFiltersOpenInPanel}
                  />
                )}
              </SearchForm>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};

export default SearchSidePanel;
