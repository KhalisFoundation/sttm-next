import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { SearchBar } from '@khalisfoundation/sikhi-ui';
import type { SearchBarProps } from '@khalisfoundation/sikhi-ui';
import { fetchQuota, type QuotaInfo } from '@/util/khalis-ai-api';
import { useGetUser } from '@/hooks/use-get-user';
import type { IUser } from '@/types/user';
// Filters (source / writer / raag) are hidden for Khalis AI for now. The code is
// kept, commented, so it can be re-enabled — imports, state, the writer/raag
// fetch, the `filters` object, and the SearchBar props are all commented below.
// import { getWriterList, getRaagList } from '@/util';
import { SEARCH_TYPES } from '@/constants';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { markFreshAsk } from '@/util/khalis-ai-fresh-ask';
import {
  KHALIS_AI_PERSONA_OPTIONS,
  useKhalisAiPersona,
  type KhalisAiPersona,
} from '@/util/khalis-ai-preferences';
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
  /**
   * Changes whenever an in-place turn settles (e.g. the parent's conversation
   * status). The composer refetches the "N left today" hint when it does, so the
   * count reflects the server-side consume instead of racing a fixed timeout.
   */
  refreshSignal?: string | number;
  /**
   * Whether to auto-focus the input on mount. Defaults to true (the home-page
   * asker). The side-panel composer turns this OFF while a question is already
   * pending/loading so it doesn't pop the on-screen keyboard on mobile and hide
   * the loading answer behind it.
   */
  autoFocus?: boolean;
  /**
   * True while a turn is streaming in this composer's chat. Disables the input
   * and blocks submitting, so a second question can't be sent until the current
   * answer finishes (sending one mid-stream would abort the in-progress turn).
   */
  busy?: boolean;
  /**
   * A standing note shown as a footnote under the input (the side panel's
   * "answers are rephrased from published translations"). A logged-in
   * reader's daily count joins it on the same line, so the composer carries
   * one quiet line beneath the box rather than two.
   */
  footnote?: string;
}

export const AskKhalisAI = ({
  className,
  wrapperVariant,
  defaultQuery = '',
  defaultSource = 'all',
  onSubmit,
  refreshSignal,
  autoFocus = true,
  busy = false,
  footnote,
  // Filters hidden — defaultWriter / defaultRaag unused for now.
  // defaultWriter = 'all',
  // defaultRaag = 'all',
}: AskKhalisAIProps) => {
  const router = useRouter();
  const [query, setQuery] = useState(defaultQuery);
  const [source] = useState(defaultSource);

  // Who the answer is written for. A standing preference shared by every
  // composer (home, search page, side panel) and read by the turn request
  // itself (see khalis-ai-api's postTurn), so nothing is passed along here.
  // Offered as the box's one filter, so it sits inside the box under the
  // input, unlabelled — its options say what it is (see _search-page.scss).
  const [persona, setPersona] = useKhalisAiPersona();
  const personaFilter = {
    persona: { options: KHALIS_AI_PERSONA_OPTIONS, position: 'left' as const },
  };

  // Small "N left today" hint. Fetched read-only (no consume) on mount, and
  // refreshed shortly after asking a follow-up in place. Shown only to a
  // logged-in reader: the anonymous allowance is a single question, so a count
  // tells them nothing the limit notice won't when they hit it.
  const { user } = useGetUser<IUser>();
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const refreshQuota = useCallback(() => {
    fetchQuota().then((q) => {
      if (q) setQuota(q);
    });
  }, []);
  useEffect(() => {
    refreshQuota();
  }, [refreshQuota]);
  // Refetch when the parent signals a turn settled (post-consume), so the count
  // is authoritative rather than timed against the in-flight request.
  useEffect(() => {
    if (refreshSignal !== undefined) refreshQuota();
  }, [refreshSignal, refreshQuota]);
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
    if (values.persona !== undefined && values.persona !== persona) {
      clickEvent({ action: ACTIONS.ASK_PERSONA_CHANGED, label: values.persona });
      setPersona(values.persona as KhalisAiPersona);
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
    // Block submitting while a turn is already streaming — no second question
    // (which would abort the in-flight one) until the current answer finishes.
    if (!activeQuery.trim() || isSearching || busy) return;
    clickEvent({ action: ACTIONS.ASK_SUBMITTED, label: `query_length:${activeQuery.length},source:${source}` });

    // Follow-up in an existing chat: hand off in place (no navigation) and clear
    // the composer so it's ready for the next question.
    if (onSubmit) {
      onSubmit(activeQuery.trim());
      setQuery('');
      // The count refreshes via `refreshSignal` when the turn settles (the
      // consume has landed by then), so no need to time it here.
      return;
    }

    setIsSearching(true);
    // Start a new chat: hand off to the shabad page without a shabad id — the
    // Khalis AI turn runs there (resolving the primary shabad + a grounded
    // answer) so the loading and progress show on the shabad page itself.
    // Marked as fresh so the page starts it even if it repeats the question
    // the current thread opened with (which a reload would otherwise look like).
    markFreshAsk(activeQuery);
    router.push(
      `${ROUTES.SHABAD}?type=${SEARCH_TYPES.ASK_A_QUESTION}&q=${encodeURIComponent(activeQuery)}&source=${source}`,
    );
    setIsSearching(false);
  };

  // Voice input is hidden for Khalis AI for now. The wiring is kept, commented,
  // so it can be re-enabled — the hook here and the mic props on the SearchBar
  // below (import `useSpeechRecognition` from the design system again).
  // const speech = useSpeechRecognition({
  //   lang: 'en-US',
  //   onResult: (transcript) => {
  //     clickEvent({ action: ACTIONS.ASK_VOICE_INPUT_SUCCEEDED, label: transcript });
  //     setQuery(transcript);
  //     // Auto-submit after giving React a tick to commit the query state
  //     setTimeout(() => handleSearch(transcript), 100);
  //   },
  //   onError: (error) => errorEvent({ action: ACTIONS.ASK_VOICE_INPUT_FAILED, label: error }),
  // });

  const quotaText =
    user && quota && Number.isFinite(quota.remaining) ? quotaHintText(quota) : null;

  return (
    <>
      <SearchBar
        // `ask-khalis-ai` opens the box two lines tall wherever the asker is
        // rendered — home page, search page, side panel — and `--empty` keeps
        // the end of the box bare until there is something to send, when the
        // enter key appears (see _search-page.scss).
        className={[
          'ask-khalis-ai',
          !query?.trim() && 'ask-khalis-ai--empty',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        variant="chat"
        wrapperVariant={wrapperVariant}
        values={{ query, source, persona }}
        // Only the persona for now; the source / writer / raag filters stay
        // hidden (see `filters` above) — they would join this object.
        filters={personaFilter}
        onChange={handleChange}
        onSearch={() => handleSearch()}
        // Voice input hidden for Khalis AI for now (see above).
        // onMicClick={!busy && speech.isSupported ? () => {
        //   clickEvent({ action: ACTIONS.ASK_VOICE_INPUT_STARTED, label: 'ask_tab' });
        //   speech.toggle();
        // } : undefined}
        // isRecording={speech.isListening}
        // stream={speech.stream}
        placeholder={busy ? 'Please wait for the current answer…' : 'Ask a question from Gurbani...'}
        // enableFilters
        textareaProps={{
          'aria-label': 'Ask a question from Gurbani',
          autoFocus,
          autoCapitalize: 'none',
          autoComplete: 'off',
          autoCorrect: 'off',
          spellCheck: false,
          rows: 2,
          // Natively disable the textarea while a turn streams (can't type/focus).
          disabled: busy,
        }}
      />
      {(footnote || quotaText) && (
        <p className="khalis-ai-composer-footnote">
          {footnote}
          {footnote && quotaText && (
            <span className="khalis-ai-composer-footnote__sep" aria-hidden="true">
              {' · '}
            </span>
          )}
          {quotaText}
        </p>
      )}
    </>
  );
};

// "70% usage left" — the share of the daily budget still available, shown as a
// percentage the reader can judge at a glance instead of a raw token count.
export function quotaHintText(quota: QuotaInfo): string {
  const remaining = Math.max(0, quota.remaining);
  const percent = quota.limit > 0 ? Math.round((remaining / quota.limit) * 100) : 0;
  return `${percent}% usage left`;
}
