import React, { useEffect, useRef, useState } from 'react';
import { buildApiUrl } from '@sttm/banidb';
import { useSelector } from 'react-redux';
import { useRouter, useSearchParams } from 'next/navigation';

import PageLoader from '../PageLoader';
import { pageView, trackEvent, ACTIONS } from '../../util/analytics';
import ShabadContent from '../../components/ShabadContent';
import Banner from '../../components/Banner/Banner';
import ListOfShabads from '../../components/ShabadContent/ListOfShabads';
import { toShabadURL, isKeyExists } from '../../util';
import { SEARCH_TYPES } from '../../constants';
import { ROUTES } from '@/routes';
import { useShabadContext } from '@/hooks';
import ShabadSkeleton from './ShabadSkeleton';

interface Props {
  random: boolean;
  highlight: string | number;
  id: string;
  isVisraam?: boolean;
  isLarivaarAssist?: boolean;
  q?: string;
  type?: string;
  navArrows?: {
    hasPrevious: boolean;
    hasNext: boolean;
    onPrevious: () => void;
    onNext: () => void;
    previousLabel?: string;
    nextLabel?: string;
  };
}

interface StoreSliceState {
  visraams: boolean;
  larivaarAssist: boolean;
}

const Shabad = (props: Props) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const state = useSelector((s: StoreSliceState) => ({
    isVisraam: s.visraams,
    isLarivaarAssist: s.larivaarAssist,
  }));

  const {
    setRephrasedTranslation,
    setRephrasedTranslationLoading,
    isRephrasedTranslationLoading,
    conversation,
    currentTurn,
    conversationHydrated,
    startConversation,
  } = useShabadContext();
  const isFromAskQuestion =
    !!props.type && parseInt(props.type as string, 10) === SEARCH_TYPES.ASK_A_QUESTION;
  const [isHideBanner, setIsHideBanner] = useState<boolean>(false);

  // Ask mode: seed the Khalis AI chat with the URL question. Follow-ups are
  // asked from the side-panel composer (they don't change the URL), so this
  // only fires for a brand-new top-level question — tracked via a ref so the
  // streaming turn updates don't re-trigger it. The main reading pane then
  // follows the newest turn (currentTurn).
  const seededQuestionRef = useRef<string | null>(null);
  // The last shabad a turn resolved. While a follow-up is still loading (its
  // selectedShabadId not in yet), the reading pane keeps showing this instead of
  // flashing back to a skeleton on every follow-up. Cleared when a new chat
  // starts so it never leaks the prior chat's shabad.
  const lastResolvedShabadIdRef = useRef<string>('');
  useEffect(() => {
    // Wait for the persisted thread to hydrate so we don't seed over a chat the
    // user is resuming.
    if (!conversationHydrated) return;
    if (!isFromAskQuestion || !props.q) return;
    // Skip if this question's chat is already loaded (a reload of an existing
    // chat — the persisted thread starts with it) or was already seeded this
    // mount. Otherwise it's a new top-level question → start a fresh chat.
    const alreadyThisChat =
      conversation.length > 0 && conversation[0].question === props.q;
    if (alreadyThisChat || seededQuestionRef.current === props.q) return;
    seededQuestionRef.current = props.q;
    lastResolvedShabadIdRef.current = '';
    startConversation(props.q);
  }, [conversationHydrated, isFromAskQuestion, props.q, conversation, startConversation]);

  useEffect(() => {
    if (currentTurn?.selectedShabadId) {
      lastResolvedShabadIdRef.current = currentTurn.selectedShabadId;
    }
  }, [currentTurn?.selectedShabadId]);

  // Q3 (AI outcomes): record each turn's terminal result once (keyed on turn id
  // so we fire once per turn, not on every streaming re-render). 'answered' is
  // the success funnel-closer; no_match/refused/error are the unresolved side.
  const aiOutcomeFiredRef = useRef<string>('');
  useEffect(() => {
    if (!currentTurn) return;
    const { id, status, selectedShabadId } = currentTurn;
    const isTerminal =
      status === 'answered' || status === 'no_match' || status === 'refused' || status === 'error';
    if (isTerminal && aiOutcomeFiredRef.current !== id) {
      aiOutcomeFiredRef.current = id;
      // The turn id groups a question's events into one flow.
      if (status === 'answered') {
        trackEvent(ACTIONS.AI_ANSWER_RECEIVED, { flow_id: id, has_shabad: !!selectedShabadId });
      } else {
        trackEvent(ACTIONS.AI_ANSWER_UNRESOLVED, { flow_id: id, status });
      }
    }
  }, [currentTurn?.id, currentTurn?.status]);

  // Keep the URL authoritative: when the latest AI turn selects a different
  // shabad, navigate through Next.js so useSearchParams updates props.id.
  useEffect(() => {
    const selectedShabadId = currentTurn?.selectedShabadId;
    if (
      !isFromAskQuestion ||
      !selectedShabadId ||
      selectedShabadId === props.id
    ) return;

    const params = new URLSearchParams(searchParams.toString());
    params.set('id', selectedShabadId);
    router.replace(ROUTES.SHABAD + '?' + params.toString(), { scroll: false });
  }, [currentTurn?.selectedShabadId, isFromAskQuestion, props.id, router, searchParams]);

  // Drive the existing answer-gated UI (ShabadMeta hides until ready) from the
  // newest turn.
  useEffect(() => {
    if (!isFromAskQuestion) {
      setRephrasedTranslationLoading(false);
      setRephrasedTranslation(null);
      return;
    }
    setRephrasedTranslationLoading(currentTurn?.status === 'loading');
    if (currentTurn?.answer) {
      setRephrasedTranslation({
        question: currentTurn.question,
        answer: currentTurn.answer,
        verse: null,
      });
    }
  }, [
    currentTurn,
    isFromAskQuestion,
    setRephrasedTranslation,
    setRephrasedTranslationLoading,
  ]);

  useEffect(() => {
    if (props.random) {
      pageView('/shabad?random');
    } else {
      pageView(
        toShabadURL({
          shabad: {
            shabadId: `${props.id}`,
            verseId: props?.highlight?.toString(),
          },
          q: props.q || '',
          type: props.type,
          source: undefined,
        })
      );
    }
  }, [props.random]);

  // The shabad to load: an explicit id, else the newest turn's primary shabad,
  // falling back to the last resolved one while a follow-up is still loading.
  const resolvedId =
    props.id || currentTurn?.selectedShabadId || lastResolvedShabadIdRef.current || '';

  // Ask mode, turn hasn't resolved a shabad yet: skeleton, or a message on a
  // terminal outcome that yields no shabad.
  if (isFromAskQuestion && !resolvedId) {
    if (
      currentTurn?.status === 'no_match' ||
      currentTurn?.status === 'refused' ||
      currentTurn?.status === 'error'
    ) {
      return (
        <div className="ai-answer-card">
          <p className="ai-answer-card__answer">
            {currentTurn.message ||
              (currentTurn.status === 'no_match'
                ? 'No matching Gurbani was found for this question.'
                : 'Sorry, this question could not be answered.')}
          </p>
        </div>
      );
    }
    // The typing indicator lives in the Khalis AI side panel — the shabad
    // section just shows the skeleton while the turn resolves a shabad.
    return <ShabadSkeleton shabadCount={1} />;
  }

  const url = buildApiUrl(
    props.random
      ? { random: props.random, API_URL: process.env.API_URL }
      : { random: props.random, id: resolvedId as unknown as number, API_URL: process.env.API_URL }
  );
  const shabadCount = resolvedId.split(',').filter((id) => id.trim()).length || 1;

  return (
    <PageLoader url={url}>
      {({ data, loading }: { data: any; loading: boolean }) =>
        loading || (isFromAskQuestion && isRephrasedTranslationLoading) ? (
          <ShabadSkeleton shabadCount={shabadCount} />
        ) : (
          <>
            {state.isVisraam && state.isLarivaarAssist && !isHideBanner && (
              <div className="banner-floating">
                <Banner
                  banner={{
                    type: '2',
                    message: `Larivaar Assist & Vishraams: Larivaar Assist will be displayed using different colors for words and the vishraams will be
                  shown by orange and red flashing icons between words to guide you when to pause.`,
                  }}
                  onCrossIconClick={() => setIsHideBanner(true)}
                />
              </div>
            )}
            {isKeyExists(data, 'shabadIds') ? (
              <ListOfShabads
                type="shabad"
                shabads={data.shabads}
                highlights={String(props.highlight)}
              />
            ) : (
              <ShabadContent
                random={props.random}
                type="shabad"
                // In ask mode, highlight the answer verse the AI used (the
                // backend's answerVerses, mapped to a banidb VerseID).
                highlight={
                  props.highlight ||
                  (isFromAskQuestion
                    ? currentTurn?.groundedVerseId ?? undefined
                    : undefined)
                }
                info={data.shabadInfo}
                gurbani={data.verses}
                nav={data.navigation}
                hideAddButton={false}
                navArrows={props.navArrows}
              />
            )}
          </>
        )
      }
    </PageLoader>
  );
};

export default Shabad;
