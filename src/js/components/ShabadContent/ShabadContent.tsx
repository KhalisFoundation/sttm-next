import React, { useEffect, useRef, useState } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useRouter, usePathname } from 'next/navigation';
import { GlobalHotKeys } from 'react-hotkeys';
import { PrimaryButton } from '@khalisfoundation/sikhi-ui';

import FootNav from '@/components/FootNav';
import Baani from '@/components/Baani';
import DeepDiveFrame from '@/components/DeepDive/DeepDiveFrame';
import RelatedShabads from '@/components/RelatedShabads';
import { ShabadNavArrowLeft, ShabadNavArrowRight } from '@/components/ShabadNavArrows';
import { MultiPageBaani } from './MultiPageBaani';
import ShabadSkeleton from '@/pages/Shabad/ShabadSkeleton';
import { useShabadContext } from '@/hooks';
import { useTermAnnotations } from '@/hooks/use-term-annotations';
import type { AiSources } from '@/hooks/use-shabad-context';

import {
  getShabadId,
  toAngURL,
} from '@/util';
import { getAiSourceField } from '@/util/api/shabad';
import { MAX_ANGS } from '@/constants';
import { ROUTES } from '@/routes';
import { ViewerShortcuts, ViewerShortcutHanders } from '../../Shortcuts';
import type { GurbaniVerse, AngPage, ShabadSource } from '@/types/shabad';
import type {
  AiTranslationsResponse,
  AiTranslationEntry,
  AiTranslationWord,
} from '@/types/ai-translations';

type ShabadContentType = 'shabad' | 'ang' | 'hukamnama' | 'sync';

// The longest a shabad waits for its AI translations before it shows
// without them (they're merged in when they arrive).
const AI_TRANSLATION_WAIT_MS = 3000;

// Passed to /api/ai-translations: "shabad" for a normal shabad,
// "bani" when the content is a Sundar Gutka baani.
type BaniType = 'shabad' | 'bani';

interface ShabadContentProps {
  gurbani?: GurbaniVerse[];
  highlight?: string | number;
  type: ShabadContentType;
  hideAddButton?: boolean;
  info: GurbaniVerse;
  nav?: {
    previous?: number | string;
    next?: number | string;
    current?: number | string;
  };
  source?: Partial<ShabadSource>;
  baniType?: BaniType;
  pages?: AngPage[];
  isLoadingContent?: boolean;
  isMultiPage?: boolean;
  random?: boolean;
  showFullScreen?: boolean;
  isAskQuestion?: boolean;
  navArrows?: {
    hasPrevious: boolean;
    hasNext: boolean;
    onPrevious: () => void;
    onNext: () => void;
    previousLabel?: string;
    nextLabel?: string;
  };
}

const ShabadContent: React.FC<ShabadContentProps> = ({
  gurbani,
  highlight,
  type,
  hideAddButton = true,
  info,
  nav = {},
  baniType = 'shabad',
  pages,
  isLoadingContent,
  isMultiPage,
  random = false,
  showFullScreen,
  isAskQuestion,
  navArrows,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const { setShabadData, setReviewEligibility, setTermAnnotationsPhase } = useShabadContext();

  // Original gurbani / pages are augmented with an `ai` translation
  // block once /api/ai-translations resolves. We hold the augmented
  // copies in state so the UI can rerender with the new
  // translation/pad-arth without blocking the initial paint.
  const [processedGurbani, setProcessedGurbani] = useState<GurbaniVerse[] | undefined>(gurbani);
  const [processedPages, setProcessedPages] = useState<AngPage[] | undefined>(pages);
  // Which AI translation types the response had for this shabad, for the
  // Meanings panel — read off the response itself rather than the merged
  // verses, so it holds in multi-page (ang) mode too, where the merge lands in
  // `processedPages` and the context's `gurbani` never carries it.
  const [aiSources, setAiSources] = useState<AiSources | undefined>(undefined);
  // The verse ids whose AI translations have arrived, failed or timed out.
  const [aiSettledKey, setAiSettledKey] = useState('');

  // AI translations arrive as a flat array per verse, each entry tagged with a
  // `type`:
  //   pss         → Prof Sahib Singh full translation  → ai.ss
  //   pss_simple  → Prof Sahib Singh - Short           → ai.pssSimple
  //   pss-padarth → Pad Arth word-by-word meanings     → ai.pss
  const mergeAiTranslations = (verses: GurbaniVerse[], data: AiTranslationsResponse) => {
    let scholarStatus = false;
    const processed = verses.map((verse) => {
      const entries = verse.verseId == null ? undefined : data.verses?.[verse.verseId];
      if (!Array.isArray(entries) || entries.length === 0) return verse;

      const ofType = (type: string) =>
        entries.filter((entry: AiTranslationEntry) => entry?.type === type);

      let text = '';
      ofType('pss').forEach((item: AiTranslationEntry) => {
        text += item.translation_text + ' ';
        scholarStatus = Boolean(item.is_scholar_reviewed) || scholarStatus;
      });

      let shortText = '';
      ofType('pss_simple').forEach((item: AiTranslationEntry) => {
        shortText += item.translation_text + ' ';
      });

      let padArth = '';
      ofType('pss-padarth')
        .flatMap((entry: AiTranslationEntry) => entry.words || [])
        .sort((a: AiTranslationWord, b: AiTranslationWord) => a.translation_id - b.translation_id)
        .forEach((item: AiTranslationWord) => {
          try {
            const parsed = JSON.parse(item.translation_text);
            padArth += `${parsed.word.unicode} - ${parsed.english_meaning},  `;
          } catch {
            // Ignore malformed pad-arth entries.
          }
        });

      return {
        ...verse,
        translation: {
          ...verse.translation,
          ai: {
            ...verse.translation?.ai,
            pss: padArth || '',
            ss: text || '',
            pssSimple: shortText || '',
          },
        },
      };
    });
    return { processed, scholarStatus };
  };

  // Tracks the verseIds for which the ai-translations merge has
  // already landed. Without this, any parent re-render that reuses the
  // same shabad but with a new array reference would re-enter this
  // effect, blast `processedGurbani` back to the raw input (wiping the
  // merged `ai.pss`/`ai.ss` block), and refetch — causing the visible
  // appear → disappear → reappear flicker on translations like
  // Prof Sahib Singh. The ref is set only after a successful merge so
  // that strict-mode double-invocation (the first fetch is cancelled
  // by cleanup) still completes a real fetch on the second pass.
  const lastMergedVerseIdsRef = useRef<string>('');
  useEffect(() => {
    // Multi-page (ang) mode resolves verses inside pages[*].page; single
    // shabad / hukamnama mode resolves directly from gurbani.
    const verseIds = isMultiPage
      ? (pages || []).flatMap(({ page }: AngPage) => page.map((verse: GurbaniVerse) => verse.verseId))
      : (gurbani || []).map((verse) => verse.verseId);
    const verseIdsKey = verseIds.join(',');
    // Same shabad re-passed with a new reference — keep the previously
    // merged ai translations and skip the refetch.
    if (verseIdsKey && verseIdsKey === lastMergedVerseIdsRef.current) return;

    setProcessedGurbani(gurbani);
    setProcessedPages(pages);
    setAiSources(undefined);
    // Reset until the fetch confirms eligibility for the new shabad, so
    // the banner doesn't carry over from the previous load.
    setReviewEligibility({
      isEligible: false,
      alreadyReviewed: false,
      newVersionAvailable: false,
      scholarReviewed: false,
    });

    if (!verseIds.length) return;

    let cancelled = false;
    const settle = () => setAiSettledKey(verseIdsKey);
    const waitTimer = setTimeout(settle, AI_TRANSLATION_WAIT_MS);
    fetch('/api/ai-translations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // bani_type: "shabad" for a normal shabad, "bani" for a Sundar Gutka baani.
      body: JSON.stringify({ verse_id: verseIds, bani_type: baniType }),
    })
      .then((res) => res.json())
      .then((data: AiTranslationsResponse) => {
        if (cancelled) return;
        if (!data?.verses) {
          settle();
          return;
        }
        const fullTranslation = Object.values(data.verses).filter(
          (entries: AiTranslationEntry[]) =>
            Array.isArray(entries) &&
            entries.some((entry: AiTranslationEntry) => entry?.type === 'pss' && entry.translation_text),
        );

        const allEntries = Object.values(data.verses).flatMap((entries) =>
          Array.isArray(entries) ? entries : [],
        );
        const hasType = (type: string) =>
          allEntries.some(
            (entry: AiTranslationEntry) =>
              entry?.type === type && (Boolean(entry.translation_text) || Boolean(entry.words?.length)),
          );
        setAiSources({ ss: hasType('pss'), pss: hasType('pss-padarth'), pssSimple: hasType('pss_simple') });

        let scholarStatus = false;
        if (isMultiPage && pages) {
          const augmentedPages = pages.map((pageData: AngPage) => {
            const { processed, scholarStatus: pageScholarStatus } = mergeAiTranslations(
              pageData.page,
              data,
            );
            scholarStatus = pageScholarStatus || scholarStatus;
            return { ...pageData, page: processed };
          });
          setProcessedPages(augmentedPages);
        } else if (gurbani) {
          const { processed, scholarStatus: gurbaniScholar } = mergeAiTranslations(gurbani, data);
          scholarStatus = gurbaniScholar;
          setProcessedGurbani(processed);
        }

        setReviewEligibility({
          isEligible: fullTranslation.length > 0,
          alreadyReviewed: false,
          newVersionAvailable: false,
          scholarReviewed: scholarStatus,
        });
        // Only now (after a successful merge) record the verseIds, so a
        // strict-mode cancelled fetch leaves the ref untouched and the
        // next pass actually fires the fetch again.
        lastMergedVerseIdsRef.current = verseIdsKey;
        settle();
      })
      .catch((error) => {
        console.error('Error fetching AI translations:', error);
        if (!cancelled) settle();
      });

    return () => {
      cancelled = true;
      clearTimeout(waitTimer);
    };
  }, [gurbani, pages, isMultiPage, baniType]);

  // Provide shabad data to context so toolbar can consume it
  useEffect(() => {
    if (processedGurbani && info) {
      setShabadData({
        type,
        info,
        gurbani: processedGurbani,
        highlight: isAskQuestion ? undefined : highlight,
        hideAddButton,
        nav,
        isMultiPage,
        aiSources,
      });
    }
  }, [type, info, processedGurbani, highlight, isAskQuestion, hideAddButton, aiSources]);

  // Clear the shabad context when this single-shabad view unmounts, so
  // navigating to the Multi View page (which renders ListOfShabads, not this)
  // doesn't leave a stale shabad driving the layout header + full-screen (#153).
  useEffect(() => () => setShabadData(null), [setShabadData]);

  // Term Annotations: underlines the phrases in Prof Sahib Singh's English
  // that need explaining, on a single shabad (not ang pages or banis).
  const shabadContentRef = useRef<HTMLDivElement>(null);
  const termAnnotations = useTermAnnotations(
    info ? getShabadId(info) : undefined,
    shabadContentRef,
    type === 'shabad' && !isMultiPage && baniType === 'shabad',
  );
  // The meta row shows how far the underlines have got.
  useEffect(() => {
    setTermAnnotationsPhase(termAnnotations.phase);
  }, [termAnnotations.phase, setTermAnnotationsPhase]);
  useEffect(() => () => setTermAnnotationsPhase(null), [setTermAnnotationsPhase]);

  // Display settings from Redux
  const splitView = useAppSelector((state) => state.splitView);
  const translationLanguages = useAppSelector((state) => state.translationLanguages);
  const transliterationLanguages = useAppSelector((state) => state.transliterationLanguages);
  const steekLanguages = useAppSelector((state) => state.steekLanguages);
  const englishTranslationLanguages = useAppSelector((state) => state.englishTranslationLanguages);
  const hindiTranslationLanguages = useAppSelector((state) => state.hindiTranslationLanguages);
  const larivaarAssist = useAppSelector((state) => state.larivaarAssist);
  const larivaar = useAppSelector((state) => state.larivaar);
  const unicode = useAppSelector((state) => state.unicode);
  const fontSize = useAppSelector((state) => state.fontSize);
  const lineHeight = useAppSelector((state) => state.lineHeight);
  const transliterationFontSize = useAppSelector((state) => state.transliterationFontSize);
  const translationFontSize = useAppSelector((state) => state.translationFontSize);
  const fontFamily = useAppSelector((state) => state.fontFamily);
  const centerAlignGurbani = useAppSelector((state) => state.centerAlignGurbani);
  const paragraphMode = useAppSelector((state) => state.paragraphMode);
  const sgBaaniLength = useAppSelector((state) => state.sgBaaniLength);
  const fullScreenMode = useAppSelector((state) => state.fullScreenMode);
  const readingMode = useAppSelector((state) => state.readingMode);
  const visraams = useAppSelector((state) => state.visraams);
  const visraamStyle = useAppSelector((state) => state.visraamStyle);

  const baniProps = {
    info,
    highlight,
    gurbani: processedGurbani,
    type,
    splitView,
    translationLanguages,
    transliterationLanguages,
    steekLanguages,
    englishTranslationLanguages,
    hindiTranslationLanguages,
    larivaarAssist,
    larivaar,
    unicode,
    fontSize,
    lineHeight,
    transliterationFontSize,
    translationFontSize,
    fontFamily,
    centerAlignGurbani,
    visraams,
    visraamStyle,
    showFullScreen,
    hideAddButton,
  };

  const getContinueButton = () => {
    if (!pages || pages.length === 0) return null;

    const lastPage = pages[pages.length - 1];
    const lastAng = lastPage.source?.pageNo;
    const source = lastPage.source?.sourceId ?? '';
    if (lastAng == null) return null;
    const isMaxAngsReached = lastAng === (MAX_ANGS[source as keyof typeof MAX_ANGS] || MAX_ANGS['G']);

    if (isMaxAngsReached) return null;

    const newUrl = toAngURL({
      ang: lastAng + 1,
      source,
      highlight: undefined,
    });

    const loadNextAng = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      router.push(newUrl, { scroll: false });
    };

    return (
      <div className="load-next-ang">
        <PrimaryButton
          variant="default"
          size="base"
          isLoading={isLoadingContent}
          onClick={loadNextAng}
        >
          Load next ang
        </PrimaryButton>
      </div>
    );
  };

  if (random) {
    router.replace(`${ROUTES.SHABAD}?id=${getShabadId(info)}`);
    return null;
  }

  const isSundarGutkaRoute = pathname.includes(ROUTES.SUNDAR_GUTKA);
  const isAmritKeertanRoute = pathname.includes(ROUTES.AMRIT_KEERTAN);
  const isParagraphMode = paragraphMode && isSundarGutkaRoute;
  const isShowFooterNav = !isMultiPage && type !== 'shabad' && type !== 'ang' && type !== 'hukamnama';
  // Not on Sangat Sync: every phone in the hall would look them up on each
  // shabad change (a burst of identical requests from one network), and the
  // page follows the desktop: opening one would leave the session.
  const isSyncRoute = pathname.startsWith(ROUTES.SYNC);
  const isShowRelatedShabads = !isAmritKeertanRoute && !isSundarGutkaRoute && !isSyncRoute && !fullScreenMode;
  // With an AI English translation selected, a shabad waits for it before it
  // shows. Otherwise it arrives after the scroll to the highlighted verse and
  // pushes that verse out of view. Ang pages don't wait: loading the next ang
  // mustn't blank the pages already on screen.
  const gurbaniKey = (gurbani || []).map((verse) => verse.verseId).join(',');
  const showsAiTranslation = (englishTranslationLanguages || []).some((source: string) =>
    getAiSourceField('english', source),
  );
  const isWaitingForAi =
    !isMultiPage && showsAiTranslation && !!gurbaniKey && gurbaniKey !== aiSettledKey;

  // Don't render the next/prev arrows until the shabad text is actually
  // on screen — otherwise they sit alone above the spinner during fetch.
  const hasRenderedShabad = isMultiPage
    ? !!(processedPages && processedPages.length > 0)
    : !isWaitingForAi && !!(processedGurbani && processedGurbani.length > 0);

  return (
    <GlobalHotKeys
      keyMap={ViewerShortcuts}
      handlers={ViewerShortcutHanders}
    >
      <>
        <div id="shabad" className={`shabad display display-${type}`}>
          <div className="shabad-container">
            {/* `shabad-content` is the scrape target for handleCopyAll. */}
            <DeepDiveFrame>
            <div className="shabad-content" ref={shabadContentRef}>
              {isMultiPage ? (
                <>
                  <MultiPageBaani
                    {...baniProps}
                    pages={processedPages && processedPages.length > 0 ? processedPages : (pages ?? [])}
                    isParagraphMode={isParagraphMode}
                    isReadingMode={readingMode}
                  />
                  {getContinueButton()}
                </>
              ) : (
                !isWaitingForAi && (
                  <Baani
                    {...baniProps}
                    sgBaaniLength={sgBaaniLength}
                    isSundarGutkaRoute={isSundarGutkaRoute}
                    isParagraphMode={isParagraphMode}
                    isReadingMode={readingMode}
                  />
                )
              )}
            </div>
            </DeepDiveFrame>
            {termAnnotations.popover}
            {/* Hide the standalone skeleton once the load-next button is on
                screen — the button takes over the loading indicator. */}
            {(isWaitingForAi || (isLoadingContent && !(isMultiPage && pages && pages.length > 0))) && (
              <ShabadSkeleton label="Loading Gurbani" shabadCount={1} />
            )}

            {isShowFooterNav && <FootNav info={info} type={type} nav={nav} />}

            {navArrows && hasRenderedShabad && (
              <div className="shabad-content-viewer__nav">
                <ShabadNavArrowLeft
                  hasPrevious={navArrows.hasPrevious}
                  onPrevious={navArrows.onPrevious}
                  previousLabel={navArrows.previousLabel}
                />
                <ShabadNavArrowRight
                  hasNext={navArrows.hasNext}
                  onNext={navArrows.onNext}
                  nextLabel={navArrows.nextLabel}
                />
              </div>
            )}

            {isShowRelatedShabads && (
              <RelatedShabads forShabadID={getShabadId(info)} />
            )}
          </div>
        </div>
      </>
    </GlobalHotKeys>
  );
};

export default ShabadContent;
