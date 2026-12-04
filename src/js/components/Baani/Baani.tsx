import React, { useState, useEffect, useRef, useCallback, useMemo, useImperativeHandle, forwardRef } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useSelector, useDispatch } from 'react-redux';
import { InView } from 'react-intersection-observer';
import { useVerseCopyOverride } from '@/hooks/use-verse-copy-override';
import { useShabadContext } from '@/hooks/use-shabad-context';
import { useTranslationSourceTooltip } from '@/hooks/use-translation-source-tooltip';
import { TranslationSourceTooltip } from './TranslationSourceTooltip';
import { toDeepDiveURL } from '@/util/deep-dive-handoff';
import { findClickedVerse } from '@/util/shabad/verse-copy';
import { Divider, GurbaniVerseList, useSharedTooltip, Icon, type ViewMode } from '@khalisfoundation/sikhi-ui';

import HighlightedSearchResult from '../Search/SearchResults/HighlightedResult';
import { MahankoshTooltipContent } from '@/components/MahankoshTooltip';
import { clickEvent, ACTIONS } from '@/util/analytics';

// ---------------------------------------------------------------------------
// Imperative tooltip manager — lives outside Baani's render cycle
// ---------------------------------------------------------------------------

interface MahankoshTooltipHandle {
  open: (element: HTMLElement, word: string) => void;
  close: () => void;
}

const MahankoshTooltipManager = forwardRef<MahankoshTooltipHandle, { onOpenChange?: (open: boolean) => void }>(
  ({ onOpenChange }, ref) => {
    const { tooltipElement, isOpen, close, open } = useSharedTooltip({
      position: 'top',
      maxWidth: 400,
      showClose: true,
    });

    const prevIsOpen = useRef(isOpen);
    useEffect(() => {
      if (prevIsOpen.current !== isOpen) {
        prevIsOpen.current = isOpen;
        onOpenChange?.(isOpen);
      }
    }, [isOpen, onOpenChange]);

    useImperativeHandle(ref, () => ({
      open: (element: HTMLElement, word: string) => {
        open(element, <MahankoshTooltipContent word={word} />);
      },
      close,
    }), [open, close]);

    return <>{tooltipElement}</>;
  }
);
MahankoshTooltipManager.displayName = 'MahankoshTooltipManager';

import {
  AKHAR_FALLBACK_FONTS,
  PUNJABI_LANGUAGE,
  STEEK_LANGUAGES,
  SG_BAANIS_LENGTH_TO_EXISTS_MAP,
} from '@/constants';

import { isShowSehajPaathModeRoute } from '@/util';

import { getLarivaarAssistColor } from '@/features/selectors';
import { SET_MAHANKOSH_TOOLTIP_ACTIVE } from '@/features/actions';
import { changeAng, prefetchAng, getActiveVerseId } from './utils';
import { useVerseActions } from './use-verse-actions';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function filterGurbaniOnSgBaaniLength<T extends Record<string, unknown>>(
  gurbani: T[],
  sgBaaniLength: string | null,
): T[] {
  const key = sgBaaniLength
    ? SG_BAANIS_LENGTH_TO_EXISTS_MAP[
        sgBaaniLength as keyof typeof SG_BAANIS_LENGTH_TO_EXISTS_MAP
      ]
    : undefined;
  return key ? gurbani.filter((c) => !!c[key]) : gurbani;
}

// What deep dive mode shows with the Gurmukhi: Prof Sahib Singh's English
// (`translation.ai.ss`, merged onto every verse by ShabadContent), the
// translation the deep dive hands over and shows. Nothing else.
const DEEP_DIVE_TRANSLATION_SOURCE = 'sahib singh english';
const NO_LANGUAGES: string[] = [];

function getOrderedSteekLanguages(selected: string[]): string[] {
  return STEEK_LANGUAGES.filter((l: string) => selected.some((sL) => sL === l));
}

function getEffectiveTranslationLanguages(translationLanguages: string[], steekLanguages: string[]): string[] {
  return steekLanguages.length
    ? translationLanguages.filter((l) => l !== PUNJABI_LANGUAGE)
    : translationLanguages;
}

// ---------------------------------------------------------------------------
// Main Baani Component
// ---------------------------------------------------------------------------

interface BaaniProps {
  gurbani?: any[];
  type: string;
  highlight?: string | number;
  splitView: boolean;
  showFullScreen?: boolean;
  isParagraphMode: boolean;
  isSundarGutkaRoute: boolean;
  isReadingMode: boolean;
  isSehajPaathMode?: boolean;
  sgBaaniLength: string | null;
  larivaarAssist: boolean;
  larivaar: boolean;
  unicode: boolean;
  fontSize: number;
  lineHeight: number;
  translationFontSize: number;
  transliterationFontSize: number;
  fontFamily?: string | null;
  centerAlignGurbani: boolean;
  transliterationLanguages: string[];
  translationLanguages: string[];
  englishTranslationLanguages: string[];
  hindiTranslationLanguages: string[];
  steekLanguages: string[];
  visraams: boolean;
  visraamStyle: string | null;
  isScroll?: boolean;
  onBaaniLineClick?: (verseId: number) => () => void;
  source?: string;
  history?: { push: (url: string, options?: { scroll?: boolean }) => void };
  ang?: number;
}

const Baani: React.FC<BaaniProps> = (props) => {
  const {
    gurbani = [],
    type,
    highlight,
    splitView,
    showFullScreen,
    isParagraphMode,
    isSundarGutkaRoute,
    isReadingMode,
    sgBaaniLength,
    larivaarAssist,
    larivaar,
    unicode,
    fontSize,
    lineHeight,
    fontFamily,
    translationFontSize,
    transliterationFontSize,
    centerAlignGurbani,
    transliterationLanguages,
    translationLanguages,
    englishTranslationLanguages,
    hindiTranslationLanguages,
    steekLanguages,
    visraams,
    visraamStyle,
    isScroll = true,
    onBaaniLineClick,
    source,
    history,
    ang,
  } = props;

  // Redux state
  const dispatch = useDispatch();
  const isMahaanKoshTooltipEnabled = useAppSelector((state) => state.mahaanKoshTooltip);
  const rightAlignGurbani = useAppSelector((state) => state.rightAlignGurbani);
  const larivaarAssistColor = useSelector(getLarivaarAssistColor);
  const isDarkMode = useAppSelector((state) => state.darkMode);

  const highlightedShabad = useMemo(() => {
    if (!gurbani?.length) return null;
    return highlight
      ? gurbani.find((v) => v.verseId === highlight) ?? gurbani[0]
      : gurbani[0];
  }, [gurbani, highlight]);

  const { actions: verseActions, menuActions: verseMenuActions } = useVerseActions({
    type,
    gurbani,
    highlightedShabad,
    transliterationLanguages,
    translationLanguages,
    steekLanguages,
    englishTranslationLanguages,
  });

  // Scopes wrapper queries to this Baani instance so the
  // selection-copy helper picks the right verses on pages that mount
  // multiple Baani components (multi-shabad view, pothi reader).
  const verseContainerRef = useRef<HTMLDivElement | null>(null);

  // Mahankosh state — selectedWordIndex/selectedLine use state (hover doesn't open tooltip)
  // activeWordIndex uses a ref + direct DOM manipulation to avoid re-rendering (which would destroy the tooltip's reference element)
  const [selectedWordIndex, setSelectedWordIndex] = useState(-1);
  const [selectedLine, setSelectedLine] = useState(-1);
  const activeElementRef = useRef<HTMLElement | null>(null);

  // Highlight ref for scroll
  const highlightRef = useRef<HTMLElement | null>(null);

  const scrollToHighlight = useCallback(() => {
    if (highlightRef.current) {
      requestAnimationFrame(() => {
        const headerOffset = 80;
        const { top } = highlightRef.current!.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + top - headerOffset, behavior: 'smooth' });
      });
    }
  }, []);

  useEffect(() => {
    if (isScroll) scrollToHighlight();
  }, []);

  useEffect(() => {
    if (isScroll) scrollToHighlight();
  }, [highlight]);

  // Determine view mode
  const isSehajPaathMode = isShowSehajPaathModeRoute(
    typeof window !== 'undefined' ? window.location.pathname : ''
  );

  let viewMode = 'mixed';
  if (showFullScreen) viewMode = 'fullscreen';
  else if (splitView) viewMode = 'split';
  else if (isReadingMode && !isSehajPaathMode) viewMode = 'reading';

  // Filter gurbani. gurbani can be momentarily undefined while shabad data is
  // still loading (see the `gurbani?.length` guard above) — default to an
  // empty array so the `.length` reads below don't throw during that window.
  const filteredGurbani = useMemo(() => {
    if (!gurbani) return [];
    return isSundarGutkaRoute
      ? filterGurbaniOnSgBaaniLength(gurbani, sgBaaniLength)
      : gurbani;
  }, [gurbani, isSundarGutkaRoute, sgBaaniLength]);

  // Deep dive mode (entered from the shabad actions; DeepDiveFrame around
  // the shabad says so): the reader is choosing a line, and the next one
  // clicked opens its deep dive. The reading is stripped down to what the
  // dive itself shows — the Gurmukhi and Prof Sahib Singh's English (see
  // util/deep-dive-handoff) — whatever the display settings say.
  const { isDeepDivePicking, setDeepDivePicking } = useShabadContext();

  // Language lists
  const orderedSteekLanguages = useMemo(
    () => (isDeepDivePicking ? [] : getOrderedSteekLanguages(steekLanguages)),
    [steekLanguages, isDeepDivePicking]
  );
  const effectiveTranslationLanguages = useMemo(
    () =>
      isDeepDivePicking
        ? []
        : getEffectiveTranslationLanguages(translationLanguages, orderedSteekLanguages),
    [translationLanguages, orderedSteekLanguages, isDeepDivePicking]
  );
  const sortedEnglishSources = useMemo(
    () =>
      isDeepDivePicking
        ? [DEEP_DIVE_TRANSLATION_SOURCE]
        : [...(englishTranslationLanguages || [])].sort(),
    [englishTranslationLanguages, isDeepDivePicking]
  );
  const shownTransliterationLanguages = isDeepDivePicking ? NO_LANGUAGES : transliterationLanguages;
  const shownSteekLanguages = isDeepDivePicking ? NO_LANGUAGES : steekLanguages;
  const hasMultipleEnglishSources = sortedEnglishSources.length > 1;
  const hasMultiplePunjabiSources = shownSteekLanguages.length > 1;
  const sortedHindiSources = useMemo(
    () => (isDeepDivePicking ? [] : [...(hindiTranslationLanguages || [])].sort()),
    [hindiTranslationLanguages, isDeepDivePicking]
  );

  // Mahankosh callbacks
  const clearMahankoshInformation = useCallback(() => {
    setSelectedLine(-1);
    setSelectedWordIndex(-1);
    // Remove active class from DOM directly
    activeElementRef.current?.classList.remove('sui-mahankosh-word--active');
    activeElementRef.current = null;
  }, []);

  const handleMahankoshWordHover = useCallback(
    (_word: string, wordIndex: number, lineIndex: number) => {
      // Don't change selection while tooltip is actively open
      if (activeElementRef.current) return;
      dispatch({ type: SET_MAHANKOSH_TOOLTIP_ACTIVE, payload: false });
      setSelectedWordIndex(wordIndex);
      setSelectedLine(lineIndex);
    },
    [dispatch]
  );

  // Imperative tooltip ref — state changes here don't re-render Baani
  const tooltipRef = useRef<MahankoshTooltipHandle>(null);
  const clickedElementRef = useRef<HTMLElement | null>(null);
  const clickedWordRef = useRef<string>('');

  // Clear all mahankosh state when tooltip is closed (close button / outside click)
  const handleTooltipOpenChange = useCallback((isOpen: boolean) => {
    if (!isOpen) {
      activeElementRef.current?.classList.remove('sui-mahankosh-word--active');
      activeElementRef.current = null;
      dispatch({ type: SET_MAHANKOSH_TOOLTIP_ACTIVE, payload: false });
      clearMahankoshInformation();
    }
  }, [dispatch, clearMahankoshInformation]);

  const handleMahankoshWordClick = useCallback(() => {
    clickEvent({ action: ACTIONS.MAHANKOSH_OPENED, label: clickedWordRef.current || '' });
    dispatch({ type: SET_MAHANKOSH_TOOLTIP_ACTIVE, payload: true });
    activeElementRef.current?.classList.remove('sui-mahankosh-word--active');
    if (clickedElementRef.current) {
      clickedElementRef.current.classList.add('sui-mahankosh-word--active');
      activeElementRef.current = clickedElementRef.current;
      tooltipRef.current?.open(clickedElementRef.current, clickedWordRef.current);
    }
  }, [dispatch]);

  const handleMahankoshWordLeave = useCallback(() => {
    // If tooltip is actively open (word was clicked), don't close on mouse leave
    if (activeElementRef.current) return;
    dispatch({ type: SET_MAHANKOSH_TOOLTIP_ACTIVE, payload: false });
    clearMahankoshInformation();
  }, [dispatch, clearMahankoshInformation]);

  // Highlight ref callback — scroll when first set
  const hasScrolled = useRef(false);
  const setHighlightRef = useCallback(
    (node: HTMLElement | null) => {
      highlightRef.current = node;
      if (node && isScroll && !hasScrolled.current) {
        hasScrolled.current = true;
        scrollToHighlight();
      }
    },
    [isScroll, scrollToHighlight]
  );

  // Tooltip attrs factory — stores clicked element for tooltip positioning
  const mahankoshTooltipAttrs = useCallback(
    (word: string) => ({
      onClick: (e: React.MouseEvent<HTMLElement>) => {
        e.stopPropagation();
        clickedElementRef.current = e.currentTarget;
        clickedWordRef.current = word;
      },
      style: { cursor: 'pointer' },
    }),
    []
  );

  // Render prop for non-larivaar mode
  const renderPlainText = useCallback(
    ({ children, highlightIndex, visraams, mahankoshIndex, activeWordIndex: activeIdx, onWordHover, onWordClick, onWordLeave, enableMahankoshTooltip, selectedWordClassName, activeWordClassName }: any) => (
      <HighlightedSearchResult
        highlightIndex={highlightIndex}
        visraams={visraams}
        mahankoshIndex={mahankoshIndex}
        activeWordIndex={activeIdx}
        selectedWordClassName={selectedWordClassName}
        activeWordClassName={activeWordClassName}
        isShowMahankoshTooltip={enableMahankoshTooltip}
        onMouseEnter={onWordHover}
        onClick={onWordClick}
        onMouseLeave={onWordLeave}
        getMahankoshAnchorProps={() => ({
          onClick: (e: React.MouseEvent) => {
            e.stopPropagation();
            clickedElementRef.current = e.currentTarget as HTMLElement;
            clickedWordRef.current = (e.currentTarget as HTMLElement).textContent?.trim() || '';
          },
          style: { cursor: 'pointer' },
        })}
      >
        {children}
      </HighlightedSearchResult>
    ),
    []
  );

  // Native ⌘C/Ctrl+C inside this Baani + the in-app Copy button copy
  // exactly the selected text, with gurmukhi as native unicode regardless
  // of the chosen font. Share sends the selected verses in full, with the
  // translations/transliterations shown.
  const { getSelectionText, getSelectedVersesText } = useVerseCopyOverride({
    containerRef: verseContainerRef,
    verses: filteredGurbani,
    displayPrefs: useMemo(
      () => ({
        translationLanguages: effectiveTranslationLanguages,
        transliterationLanguages: shownTransliterationLanguages,
        englishTranslationLanguages: sortedEnglishSources,
        hindiTranslationLanguages: sortedHindiSources,
        steekLanguages: orderedSteekLanguages,
      }),
      [
        effectiveTranslationLanguages,
        shownTransliterationLanguages,
        sortedEnglishSources,
        sortedHindiSources,
        orderedSteekLanguages,
      ],
    ),
  });

  // The line clicked in deep dive mode opens its deep dive, with its
  // Gurmukhi and translation handed over so the next page shows them at
  // once. Caught before word tooltips, which the click would otherwise be
  // for.
  // Names a translation's source in full while its trailing initials are
  // hovered (the initials themselves are drawn by the stylesheet).
  const sourceTooltip = useTranslationSourceTooltip();

  const onDeepDivePickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    const root = verseContainerRef.current;
    const target = event.target as Element;
    const verse =
      root && !target.closest('a, button')
        ? findClickedVerse(root, target, filteredGurbani)
        : null;
    if (!verse) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    clickEvent({
      action: ACTIONS.DEEP_DIVE_OPENED,
      label: `pick:${verse.verseId}`,
    });
    setDeepDivePicking(false);
    window.location.href = toDeepDiveURL([verse]);
  };

  return (
    <>
      {/* With several English or Punjabi sources on, each translation is
          tagged with its source's initials and stands a unit gap from the
          next (see _translation-sources.scss); hovering the initials names
          the source. */}
      <div
        ref={verseContainerRef}
        style={{
          display: 'contents',
          ...(fontFamily
            ? { '--sui-akhar-fallback-font': AKHAR_FALLBACK_FONTS[fontFamily] ?? fontFamily }
            : {}),
        } as React.CSSProperties}
        className={
          [
            hasMultipleEnglishSources && 'multi-english-sources',
            hasMultiplePunjabiSources && 'multi-punjabi-sources',
            isDeepDivePicking && 'deep-dive-picking',
          ]
            .filter(Boolean)
            .join(' ') || undefined
        }
        onClickCapture={isDeepDivePicking ? onDeepDivePickCapture : undefined}
        {...(hasMultipleEnglishSources || hasMultiplePunjabiSources ? sourceTooltip.handlers : {})}
      >
      <TranslationSourceTooltip tooltip={sourceTooltip.tooltip} />
      <GurbaniVerseList
        verses={filteredGurbani}
        highlight={highlight != null ? parseInt(String(highlight), 10) : undefined}
        activeVerse={getActiveVerseId(filteredGurbani, highlight)}
        viewMode={viewMode as ViewMode}
        unicode={unicode}
        larivaar={larivaar}
        larivaarAssist={larivaarAssist}
        larivaarAssistColor={larivaarAssistColor}
        visraams={visraams}
        visraamStyle={visraamStyle as 'colored-words' | 'gradient-bg'}
        fontSize={fontSize / 16}
        lineHeight={lineHeight}
        fontFamily={fontFamily ?? 'inherit'}
        translationFontSize={translationFontSize / 16}
        transliterationFontSize={transliterationFontSize / 16}
        centerAlign={centerAlignGurbani || showFullScreen}
        rightAlign={rightAlignGurbani}
        isReadingMode={isReadingMode}
        isParagraphMode={isParagraphMode}
        transliterationLanguages={shownTransliterationLanguages}
        translationLanguages={effectiveTranslationLanguages}
        englishTranslationSources={sortedEnglishSources}
        hindiTranslationSources={sortedHindiSources}
        steekLanguages={shownSteekLanguages}
        enableMahankoshTooltip={isMahaanKoshTooltipEnabled}
        mahankosh={{
          onWordHover: handleMahankoshWordHover,
          onWordClick: handleMahankoshWordClick,
          onWordLeave: handleMahankoshWordLeave,
          // sikhi-ui spreads these onto each word (handlers and style too); its
          // type only allows string attributes.
          tooltipAttrs: mahankoshTooltipAttrs as unknown as (content: string) => Record<string, string>,
          selectedLine,
          selectedWordIndex,
          isDarkMode,
        }}
        actions={verseActions}
        menuActions={verseMenuActions}
        renderPlainText={renderPlainText}
        enableTextSelection
        selectionActions={[
          {
            icon: <Icon name="copy" className="sui-icon--sm" />,
            label: 'Copy',
            onClick: (text: string) => {
              const out = getSelectionText(text);
              clickEvent({ action: ACTIONS.TEXT_SELECTION_COPY, label: `length:${out.length}` });
              navigator.clipboard.writeText(out).then(() => {
                import('@/util').then(({ showToast }) => showToast('Copied to clipboard'));
              });
            },
          },
          {
            icon: <Icon name="share" className="sui-icon--sm" />,
            label: 'Share',
            onClick: (text: string) => {
              const out = getSelectedVersesText(text);
              clickEvent({ action: ACTIONS.TEXT_SELECTION_SHARE, label: `length:${out.length}` });
              if (navigator.share) {
                navigator.share({ text: out }).catch(() => { });
              } else {
                navigator.clipboard.writeText(out).then(() => {
                  import('@/util').then(({ showToast }) => showToast('Copied to clipboard'));
                });
              }
            },
          },
        ]}
        onVerseClick={
          onBaaniLineClick
            ? (verseId: number) => onBaaniLineClick(verseId)()
            : undefined
        }
        highlightRef={setHighlightRef}
      />
      </div>
      {isSehajPaathMode && source && ang != null && (
        <>
          <InView onChange={prefetchAng}>
            <div data-first-paragraph data-ang={ang} />
          </InView>
          <InView onChange={history ? changeAng({ history, source, ang }) : undefined}>
            <div data-middle-paragraph data-ang={ang} />
          </InView>
          <div className="ang-separator">
            <Divider variant="fade" className="ang-separator__line" />
            <h4 className="ang-separator__label">
              {source === 'G' ? 'Ang' : 'Pannaa'} {ang + 1}
            </h4>
            <Divider variant="fade" className="ang-separator__line" />
          </div>
        </>
      )}
      <MahankoshTooltipManager ref={tooltipRef} onOpenChange={handleTooltipOpenChange} />
    </>
  );
};

export default React.memo(Baani);
