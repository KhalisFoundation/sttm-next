import React, { createContext, useContext, useState, useCallback, useMemo, useRef } from 'react';
import { useSelector } from 'react-redux';
import { usePathname } from 'next/navigation';

import {
  getShabadId,
  getSourceId,
  getAng,
  showToast,
  copyToClipboard,
  clickEvent,
  ACTIONS,
  errorEvent,
} from '@/util';
import { buildVerseBlock } from '@/util/shabad/verse-copy';
import { filterGurbaniOnSgBaaniLength } from '@/util/sundar-gutka/filter-by-baani-length';
import { explainableShabad, isSundarGutkaPath } from '@/util/shabad/explainable-shabad';
import { TEXTS } from '@/constants';
import {
  useKhalisAiConversation,
  type ConversationTurn,
} from '@/hooks/use-khalis-ai-turn';
import type { TurnFeedback } from '@/util/khalis-ai-api';

import type { GurbaniVerse } from '@/types/shabad';
import type { AnnotationPhase } from '@/util/annotate-api';

type ShabadContentType = 'shabad' | 'ang' | 'hukamnama' | 'sync';

export type AiSources = { ss: boolean; pss: boolean; pssSimple: boolean };

interface ShabadData {
  type: ShabadContentType;
  // Loosely-typed shabad/ang metadata and verse list: consumers (ShabadActions,
  // ExplainShabadChip, Meanings) read these against divergent verse shapes
  // (Verse / IShabad), so tightening to GurbaniVerse here cascades type errors
  // across those call sites. Left permissive until those verse types are unified.
  info: any;
  gurbani: any[];
  highlight?: string | number;
  hideAddButton?: boolean;
  nav?: { previous?: number | string; next?: number | string };
  isMultiPage?: boolean;
  /** Multi View (multiple shabads on one page): `gurbani` holds every shabad's
   *  verses in sequence so Present shows them all, and the layout header
   *  (ShabadMeta) is suppressed since ListOfShabads renders its own per-shabad
   *  meta. */
  isMultiView?: boolean;
  /** Which Prof Sahib Singh (AI) translations the shabad has, keyed by their
   *  `translation.ai` field. These come from /api/ai-translations, separately
   *  from the shabad itself, so they can't be judged from `gurbani` alone.
   *  Unset until that fetch succeeds (and on views that don't make it), in
   *  which case the Meanings panel treats them as available. */
  aiSources?: AiSources;
  /** Multi View only: the shabads kept as structured groups so full-screen
   *  (Present) can render each with its own header + divider instead of one
   *  undifferentiated verse run. */
  multiViewShabads?: { info: any; nav?: any; verses: any[]; isBani?: boolean }[];
}

interface RephrasedTranslation {
  question: string;
  answer: string;
  verse: GurbaniVerse | null;
}

export interface ReviewEligibility {
  isEligible: boolean;
  alreadyReviewed: boolean;
  newVersionAvailable: boolean;
  scholarReviewed: boolean;
}

const DEFAULT_REVIEW_ELIGIBILITY: ReviewEligibility = {
  isEligible: false,
  alreadyReviewed: false,
  newVersionAvailable: false,
  scholarReviewed: false,
};

interface ShabadContextValue {
  shabadData: ShabadData | null;
  // Accepts null to clear the context — e.g. on unmount, so a stale single
  // shabad doesn't leak into the Multi View page's header / full-screen.
  setShabadData: (data: ShabadData | null) => void;
  handleCopyAll: () => void;
  handleEmbed: () => void;
  rephrasedTranslation: RephrasedTranslation | null;
  setRephrasedTranslation: (data: RephrasedTranslation | null) => void;
  isRephrasedTranslationLoading: boolean;
  setRephrasedTranslationLoading: (loading: boolean) => void;
  reviewEligibility: ReviewEligibility;
  setReviewEligibility: (eligibility: ReviewEligibility) => void;
  /** Deep dive mode: the reader asked to dive (from the shabad actions) and
   *  is choosing a line — the next line clicked opens its deep dive. Shared
   *  between the actions menu, the banner announcing the mode and Baani. */
  isDeepDivePicking: boolean;
  setDeepDivePicking: (picking: boolean) => void;
  /** How far the shabad's phrase underlines (Term Annotations) have got: set
   *  by the shabad content, shown by the meta row's loading indicator. */
  termAnnotationsPhase: AnnotationPhase | null;
  setTermAnnotationsPhase: (phase: AnnotationPhase | null) => void;
  // Khalis AI chat as a growing thread, shared between the shabad section (main
  // reading pane follows the newest turn) and the side panel (renders the whole
  // thread + composer). `startConversation` begins a fresh chat; `askFollowUp`
  // appends to it within the same backend session.
  conversation: ConversationTurn[];
  currentTurn: ConversationTurn | null;
  /** True once the persisted thread has been restored from localStorage. */
  conversationHydrated: boolean;
  startConversation: (question: string) => void;
  askFollowUp: (question: string) => void;
  resetConversation: () => void;
  /** Post a `/explain <shabadId>` turn into the chat, answered by the explain
   *  endpoint. Only the shabad id is sent; `verse`, when given, is what the
   *  message shows in place of the id. */
  explainShabad: (shabadId: number, verse?: string | null) => void;
  /** Re-ground a turn's answer in a user-chosen shabad (banidb ShabadID). */
  regenerateForShabad: (turnId: string, banidbShabadId: string) => void;
  /** The reader's vote on a turn's answer, sent to the backend. */
  rateTurn: (turnId: string, feedback: TurnFeedback) => Promise<void>;
  /** Answer a message that was routed to /find as a question instead. */
  answerInstead: (turnId: string) => void;
}

const ShabadContext = createContext<ShabadContextValue>({
  shabadData: null,
  setShabadData: () => {},
  handleCopyAll: () => {},
  handleEmbed: () => {},
  rephrasedTranslation: null,
  setRephrasedTranslation: () => {},
  isRephrasedTranslationLoading: false,
  setRephrasedTranslationLoading: () => {},
  reviewEligibility: DEFAULT_REVIEW_ELIGIBILITY,
  setReviewEligibility: () => {},
  isDeepDivePicking: false,
  setDeepDivePicking: () => {},
  termAnnotationsPhase: null,
  setTermAnnotationsPhase: () => {},
  conversation: [],
  currentTurn: null,
  conversationHydrated: false,
  startConversation: () => {},
  askFollowUp: () => {},
  resetConversation: () => {},
  explainShabad: () => {},
  regenerateForShabad: () => {},
  rateTurn: () => Promise.resolve(),
  answerInstead: () => {},
});

export const ShabadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [shabadData, setShabadData] = useState<ShabadData | null>(null);
  const [rephrasedTranslation, setRephrasedTranslation] = useState<RephrasedTranslation | null>(null);
  const [isRephrasedTranslationLoading, setRephrasedTranslationLoading] = useState(false);
  const [reviewEligibility, setReviewEligibility] = useState<ReviewEligibility>(
    DEFAULT_REVIEW_ELIGIBILITY,
  );
  const [isDeepDivePicking, setDeepDivePicking] = useState(false);
  const [termAnnotationsPhase, setTermAnnotationsPhase] = useState<AnnotationPhase | null>(null);
  // The shabad open on the page, which a bare `/explain` typed into the chat
  // explains. Read through a ref so the chat's callbacks stay stable.
  const pathname = usePathname();
  const openShabadRef = useRef(shabadData);
  openShabadRef.current = shabadData;
  const isSundarGutka = isSundarGutkaPath(pathname);
  const currentShabad = useCallback(
    () => explainableShabad(openShabadRef.current, { isSundarGutka }),
    [isSundarGutka],
  );
  const {
    turns: conversation,
    currentTurn,
    hydrated: conversationHydrated,
    ask: askFollowUp,
    start: startConversation,
    reset: resetConversation,
    explain: explainShabad,
    regenerate: regenerateForShabad,
    rate: rateTurn,
    answerInstead,
  } = useKhalisAiConversation({ currentShabad });

  const translationLanguages = useSelector((state: { translationLanguages: string[] }) => state.translationLanguages);
  const transliterationLanguages = useSelector((state: { transliterationLanguages: string[] }) => state.transliterationLanguages);
  const englishTranslationLanguages = useSelector((state: { englishTranslationLanguages: string[] }) => state.englishTranslationLanguages);
  const hindiTranslationLanguages = useSelector((state: { hindiTranslationLanguages: string[] }) => state.hindiTranslationLanguages);
  const steekLanguages = useSelector((state: { steekLanguages: string[] }) => state.steekLanguages);
  const sgBaaniLength = useSelector((state: { sgBaaniLength: string | null }) => state.sgBaaniLength);

  // Build the copy text from the source data (gurmukhi as native unicode +
  // the user's enabled translations/transliterations/steek) rather than
  // scraping the DOM — DOM text is font-coupled ASCII for legacy fonts
  // (Anmol Lipi, Gurbani Akhar, …), which would copy as latin characters.
  const handleCopyAll = useCallback(() => {
    // A Sundar Gutka bani: only the verses in the chosen bani length, as shown.
    const all = shabadData?.gurbani ?? [];
    const verses = isSundarGutka ? filterGurbaniOnSgBaaniLength(all, sgBaaniLength) : all;
    const text = verses
      .map((verse) =>
        buildVerseBlock(verse, {
          translationLanguages,
          transliterationLanguages,
          englishTranslationLanguages,
          hindiTranslationLanguages,
          steekLanguages,
        }),
      )
      .filter(Boolean)
      .join('\n\n')
      .trim();
    if (!text) {
      errorEvent({ action: 'copy-all-failure', label: 'empty' });
      return;
    }
    copyToClipboard(text)
      .then(() => showToast(TEXTS.GURBAANI_COPIED))
      .then(() => clickEvent({ action: ACTIONS.SHARE, label: 'copy-all' }))
      .catch(({ message: label = '' } = {}) =>
        errorEvent({ action: 'copy-all-failure', label }),
      );
  }, [
    shabadData,
    isSundarGutka,
    sgBaaniLength,
    translationLanguages,
    transliterationLanguages,
    englishTranslationLanguages,
    hindiTranslationLanguages,
    steekLanguages,
  ]);

  const handleEmbed = useCallback(() => {
    if (!shabadData) return;
    const { type, info } = shabadData;

    clickEvent({ action: ACTIONS.SHARE, label: 'embed' });

    const attrs = [
      `data-sttm-height="500"`,
      `data-sttm-width="500"`,
      type === 'ang'
        ? `data-sttm-ang="${getAng(info.source ?? info)}" data-sttm-source="${getSourceId(info)}"`
        : `data-sttm-id="${getShabadId(info)}"`,
    ].join(' ');

    Promise.resolve(
      `<div ${attrs}><a href="https://sttm.co/${
        type === 'ang'
          ? 'ang?ang=' + getAng(info.source ?? info) + '&source=' + getSourceId(info)
          : 'shabad?id=' + getShabadId(info)
      }">SikhiToTheMax</a></div><script async src="${window.location.origin}/embed.js"></script>`
    )
      .then(copyToClipboard)
      .then(() => showToast(TEXTS.EMBED_COPIED))
      .catch(() => showToast(TEXTS.EMBED_FAILURE));
  }, [shabadData]);

  const value = useMemo(() => ({
    shabadData,
    setShabadData,
    handleCopyAll,
    handleEmbed,
    rephrasedTranslation,
    setRephrasedTranslation,
    isRephrasedTranslationLoading,
    setRephrasedTranslationLoading,
    reviewEligibility,
    setReviewEligibility,
    isDeepDivePicking,
    setDeepDivePicking,
    termAnnotationsPhase,
    setTermAnnotationsPhase,
    conversation,
    currentTurn,
    conversationHydrated,
    startConversation,
    askFollowUp,
    resetConversation,
    explainShabad,
    regenerateForShabad,
    rateTurn,
    answerInstead,
  }), [shabadData, handleCopyAll, handleEmbed, rephrasedTranslation, isRephrasedTranslationLoading, reviewEligibility, isDeepDivePicking, termAnnotationsPhase, conversation, currentTurn, conversationHydrated, startConversation, askFollowUp, resetConversation, explainShabad, regenerateForShabad, rateTurn, answerInstead]);

  return (
    <ShabadContext.Provider value={value}>
      {children}
    </ShabadContext.Provider>
  );
};

export const useShabadContext = () => useContext(ShabadContext);
