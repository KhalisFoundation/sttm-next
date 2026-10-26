import React, { useEffect, useRef, useState } from 'react';
import { buildApiUrl } from '@sttm/banidb';
import { useSelector } from 'react-redux';
import { useRouter, useSearchParams } from 'next/navigation';

import PageLoader from '../PageLoader';
import { pageView } from '../../util/analytics';
import ShabadContent from '../../components/ShabadContent';
import Banner from '../../components/Banner/Banner';
import ListOfShabads from '../../components/ShabadContent/ListOfShabads';
import { toShabadURL, isKeyExists } from '../../util';
import { SEARCH_TYPES } from '../../constants';
import { ROUTES } from '@/routes';
import { useShabadContext } from '@/hooks';
import { KhalisAiEmptyTurn } from '@/components/Search/KhalisAiEmptyTurn';
import { isExplainTurn } from '@/hooks/use-khalis-ai-turn';
import { consumeFreshAsk } from '@/util/khalis-ai-fresh-ask';
import ShabadSkeleton from './ShabadSkeleton';
import GenericError, { BalpreetSingh } from '../../components/GenericError';
import { TEXTS } from '../../constants/texts';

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
    if (!isFromAskQuestion) return;
    // No question in the URL: nothing to seed, and whatever was seeded before
    // is over — so the same question asked again later starts a fresh chat.
    if (!props.q) {
      seededQuestionRef.current = null;
      return;
    }
    if (seededQuestionRef.current === props.q) return;
    seededQuestionRef.current = props.q;
    // Asked just now from a composer outside the chat (home page, search
    // page): a new chat, whatever the thread holds — even the same question,
    // which the reload check below would otherwise mistake for a reload.
    const fresh = consumeFreshAsk(props.q);
    // A reload of an existing chat: the persisted thread starts with this
    // question. Count it as seeded — clearing the chat empties the thread
    // before the URL's `q` catches up, and that gap must not read as a new
    // question and re-ask the one just cleared.
    const alreadyThisChat =
      conversation.length > 0 && conversation[0].question === props.q;
    if (!fresh && alreadyThisChat) return;
    lastResolvedShabadIdRef.current = '';
    startConversation(props.q);
  }, [conversationHydrated, isFromAskQuestion, props.q, conversation, startConversation]);

  useEffect(() => {
    if (currentTurn?.selectedShabadId) {
      lastResolvedShabadIdRef.current = currentTurn.selectedShabadId;
    }
  }, [currentTurn?.selectedShabadId]);

  // Keep the URL authoritative: when the latest AI turn selects a shabad,
  // navigate through Next.js so useSearchParams updates props.id. Each
  // resolved turn is followed once (keyed by turn + shabad, so a regenerated
  // turn is followed again): after that the reader may open an earlier turn's
  // shabad from the chat (the answer card's expand control sets `id` and
  // `highlight`), and the pane must stay on it rather than snap back here.
  const followedTurnRef = useRef<string | null>(null);
  useEffect(() => {
    const selectedShabadId = currentTurn?.selectedShabadId;
    if (!isFromAskQuestion || !currentTurn || !selectedShabadId) return;
    const key = `${currentTurn.id}:${selectedShabadId}`;
    if (followedTurnRef.current === key) return;
    const isFirst = followedTurnRef.current === null;
    followedTurnRef.current = key;
    // Mounted with a shabad already in the URL — a reload, or a turn's shabad
    // opened from the chat on another page — that shabad stays.
    if (isFirst && props.id) return;

    const params = new URLSearchParams(searchParams.toString());
    // A highlight pinned by opening an earlier turn's shabad; the new turn's
    // own answer verse (currentTurn.groundedVerseId) takes over below.
    if (selectedShabadId === props.id && !params.has('highlight')) return;
    params.set('id', selectedShabadId);
    params.delete('highlight');
    router.replace(ROUTES.SHABAD + '?' + params.toString(), { scroll: false });
  }, [currentTurn, isFromAskQuestion, props.id, router, searchParams]);

  // Drive the existing answer-gated UI (ShabadMeta hides until ready) from the
  // newest turn.
  useEffect(() => {
    if (!isFromAskQuestion) {
      setRephrasedTranslationLoading(false);
      setRephrasedTranslation(null);
      return;
    }
    // The skeleton (and the hidden meta) only while a question streams with
    // nothing to show yet — the first ask, before any shabad has resolved. A
    // follow-up keeps the shabad already showing until it resolves its own
    // (the pane then follows it, see resolvedId), and an explain turn answers
    // about the shabad already showing, so neither goes back to a skeleton.
    const hasShabad = Boolean(props.id || lastResolvedShabadIdRef.current);
    setRephrasedTranslationLoading(
      currentTurn?.status === 'loading' && !isExplainTurn(currentTurn) && !hasShabad,
    );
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
    props.id,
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
    // No question yet (a fresh /shabad?type=9, or the chat was cleared): say
    // what the pane is waiting for rather than showing a skeleton forever.
    if (!currentTurn) {
      return (
        <div className="ai-answer-card">
          <p className="ai-answer-card__answer">{TEXTS.ASK_PROMPT}</p>
        </div>
      );
    }
    // Any settled status is terminal, including the daily limit and an answer
    // that named no shabad; only a turn still loading shows the skeleton.
    if (currentTurn.status === 'answered') {
      return (
        <div className="ai-answer-card">
          <p className="ai-answer-card__answer">{TEXTS.ASK_ANSWERED_WITHOUT_SHABAD}</p>
        </div>
      );
    }
    if (currentTurn.status !== 'loading' && currentTurn.status !== 'idle') {
      return <KhalisAiEmptyTurn turn={currentTurn} />;
    }
    // The typing indicator lives in the Khalis AI side panel — the shabad
    // section just shows the skeleton while the turn resolves a shabad.
    return <ShabadSkeleton shabadCount={1} />;
  }

  // A shabad id is one or more numbers ("123" or "123,456"). Anything else in
  // the URL gets a not-found message rather than a request BaniDB can't serve.
  if (!props.random && resolvedId && !/^\s*\d+(\s*,\s*\d+)*\s*$/.test(String(resolvedId))) {
    return (
      <GenericError
        title={TEXTS.SHABAD_NOT_FOUND}
        description={TEXTS.SHABAD_NOT_FOUND_DESCRIPTION(String(resolvedId))}
        image={BalpreetSingh}
      />
    );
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
            {!isKeyExists(data, 'shabadIds') && !Array.isArray(data?.verses) ? (
              <GenericError
                title={TEXTS.LOAD_ERROR}
                description={TEXTS.LOAD_ERROR_DESCRIPTION}
                image={BalpreetSingh}
              />
            ) : isKeyExists(data, 'shabadIds') ? (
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
