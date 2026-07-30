import React, { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useRouter, usePathname } from 'next/navigation';
import { GlobalHotKeys } from 'react-hotkeys';
import { PrimaryButton } from '@sikhi-ui/core';

import FootNav from '@/components/FootNav';
import Baani from '@/components/Baani';
import RelatedShabads from '@/components/RelatedShabads';
import { ShabadNavArrowLeft, ShabadNavArrowRight } from '@/components/ShabadNavArrows';
import { MultiPageBaani } from './MultiPageBaani';
import ShabadSkeleton from '@/pages/Shabad/ShabadSkeleton';
import { useShabadContext } from '@/hooks';

import {
  getShabadId,
  toAngURL,
} from '@/util';
import { MAX_ANGS } from '@/constants';
import { ROUTES } from '@/routes';
import { ViewerShortcuts, ViewerShortcutHanders } from '../../Shortcuts';

type ShabadContentType = 'shabad' | 'ang' | 'hukamnama' | 'sync';

interface ShabadContentProps {
  gurbani?: any[];
  highlight?: string | number;
  type: ShabadContentType;
  hideAddButton?: boolean;
  info: any;
  nav?: {
    previous?: number | string;
    next?: number | string;
  };
  pages?: any[];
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
  const { setShabadData, setReviewEligibility } = useShabadContext();

  // Original gurbani / pages are augmented with an `ai` translation
  // block once /api/ai-translations resolves. We hold the augmented
  // copies in state so the UI can rerender with the new
  // translation/pad-arth without blocking the initial paint.
  const [processedGurbani, setProcessedGurbani] = useState<any[] | undefined>(gurbani);
  const [processedPages, setProcessedPages] = useState<any[] | undefined>(pages);

  const mergeAiTranslations = (verses: any[], data: any) => {
    let scholarStatus = false;
    const processed = verses.map((verse) => {
      const aiTranslation = data.verses?.[verse.verseId];
      if (!aiTranslation) return verse;

      if (aiTranslation.text?.length > 0) {
        scholarStatus = aiTranslation.text[0]?.is_scholar_reviewed ?? scholarStatus;
      }

      let padArth = '';
      let text = '';
      const padArthArray = aiTranslation.padArth
        ? [...aiTranslation.padArth].sort(
            (a: any, b: any) => a.translation_id - b.translation_id,
          )
        : [];
      padArthArray.forEach((item: any) => {
        try {
          const parsed = JSON.parse(item.translation_text);
          padArth += `${parsed.word.unicode} - ${parsed.english_meaning},  `;
        } catch {
          // Ignore malformed pad-arth entries.
        }
      });
      (aiTranslation.text || []).forEach((item: any) => {
        text += item.translation_text + ' ';
      });

      return {
        ...verse,
        translation: {
          ...verse.translation,
          ai: { pss: padArth || '', ss: text || '' },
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
      ? (pages || []).flatMap(({ page }: any) => page.map((verse: any) => verse.verseId))
      : (gurbani || []).map((verse) => verse.verseId);
    const verseIdsKey = verseIds.join(',');
    // Same shabad re-passed with a new reference — keep the previously
    // merged ai translations and skip the refetch.
    if (verseIdsKey && verseIdsKey === lastMergedVerseIdsRef.current) return;

    setProcessedGurbani(gurbani);
    setProcessedPages(pages);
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
    fetch('/api/ai-translations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verse_id: verseIds }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data?.verses) return;
        const fullTranslation = Object.values(data.verses).filter(
          (obj: any) => obj?.text?.length > 0,
        );

        let scholarStatus = false;
        if (isMultiPage && pages) {
          const augmentedPages = pages.map((pageData: any) => {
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
      })
      .catch((error) => {
        console.error('Error fetching AI translations:', error);
      });

    return () => {
      cancelled = true;
    };
  }, [gurbani, pages, isMultiPage]);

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
      });
    }
  }, [type, info, processedGurbani, highlight, isAskQuestion, hideAddButton]);

  // Display settings from Redux
  const splitView = useSelector((state: any) => state.splitView);
  const translationLanguages = useSelector((state: any) => state.translationLanguages);
  const transliterationLanguages = useSelector((state: any) => state.transliterationLanguages);
  const steekLanguages = useSelector((state: any) => state.steekLanguages);
  const englishTranslationLanguages = useSelector((state: any) => state.englishTranslationLanguages);
  const hindiTranslationLanguages = useSelector((state: any) => state.hindiTranslationLanguages);
  const larivaarAssist = useSelector((state: any) => state.larivaarAssist);
  const larivaar = useSelector((state: any) => state.larivaar);
  const unicode = useSelector((state: any) => state.unicode);
  const fontSize = useSelector((state: any) => state.fontSize);
  const lineHeight = useSelector((state: any) => state.lineHeight);
  const transliterationFontSize = useSelector((state: any) => state.transliterationFontSize);
  const translationFontSize = useSelector((state: any) => state.translationFontSize);
  const fontFamily = useSelector((state: any) => state.fontFamily);
  const centerAlignGurbani = useSelector((state: any) => state.centerAlignGurbani);
  const paragraphMode = useSelector((state: any) => state.paragraphMode);
  const sgBaaniLength = useSelector((state: any) => state.sgBaaniLength);
  const fullScreenMode = useSelector((state: any) => state.fullScreenMode);
  const readingMode = useSelector((state: any) => state.readingMode);
  const visraams = useSelector((state: any) => state.visraams);
  const visraamStyle = useSelector((state: any) => state.visraamStyle);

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
    const lastAng = lastPage.source.pageNo;
    const source = lastPage.source.sourceId;
    const isMaxAngsReached = lastAng === (MAX_ANGS[source] || MAX_ANGS['G']);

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
  const isShowRelatedShabads = !isAmritKeertanRoute && !isSundarGutkaRoute && !fullScreenMode;
  // Don't render the next/prev arrows until the shabad text is actually
  // on screen — otherwise they sit alone above the spinner during fetch.
  const hasRenderedShabad = isMultiPage
    ? !!(processedPages && processedPages.length > 0)
    : !!(processedGurbani && processedGurbani.length > 0);

  return (
    <GlobalHotKeys
      keyMap={ViewerShortcuts}
      handlers={ViewerShortcutHanders}
      root
    >
      <>
        <div id="shabad" className={`shabad display display-${type}`}>
          <div className="shabad-container">
            {/* `shabad-content` is the scrape target for handleCopyAll. */}
            <div className="shabad-content">
              {isMultiPage ? (
                <>
                  <MultiPageBaani
                    {...baniProps}
                    pages={processedPages && processedPages.length > 0 ? processedPages : pages}
                    isParagraphMode={isParagraphMode}
                    isReadingMode={readingMode}
                  />
                  {getContinueButton()}
                </>
              ) : (
                <Baani
                  {...baniProps}
                  sgBaaniLength={sgBaaniLength}
                  isSundarGutkaRoute={isSundarGutkaRoute}
                  isParagraphMode={isParagraphMode}
                  isReadingMode={readingMode}
                />
              )}
            </div>
            {/* Hide the standalone skeleton once the load-next button is on
                screen — the button takes over the loading indicator. */}
            {isLoadingContent && !(isMultiPage && pages && pages.length > 0) && (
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
