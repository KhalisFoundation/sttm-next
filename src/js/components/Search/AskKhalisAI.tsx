import React, { useState, useEffect, useLayoutEffect, useCallback, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { SearchBar, SimpleSelect } from '@khalisfoundation/sikhi-ui';
import type { SearchBarProps } from '@khalisfoundation/sikhi-ui';
import { fetchQuota, type QuotaInfo } from '@/util/khalis-ai-api';
// Filters (source / writer / raag) are hidden for Khalis AI for now. The code is
// kept, commented, so it can be re-enabled — imports, state, the writer/raag
// fetch, the `filters` object, and the SearchBar props are all commented below.
// import { getWriterList, getRaagList } from '@/util';
import { SEARCH_TYPES } from '@/constants';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { markFreshAsk } from '@/util/khalis-ai-fresh-ask';
import {
  ASK_EXAMPLE,
  EXPLAIN_EXAMPLE,
  EXPLAIN_EXAMPLE_IN_CHAT,
  FIND_EXAMPLES,
  composeQuestion,
  nextFindExample,
  type KhalisAiCommandName,
} from '@/util/khalis-ai-commands';
import { ROUTES } from '@/routes';
import {
  KHALIS_AI_COMMANDS,
  KhalisAiCommandMenu,
  commandOptionId,
  matchingCommands,
  type KhalisAiCommand,
} from './KhalisAiCommandMenu';

// The dropdown's options: each command as it is typed.
const COMMAND_OPTIONS = KHALIS_AI_COMMANDS.map(({ name }) => ({ value: name, label: `/${name}` }));

// Where the design system's chat SearchBar keeps its filters button: the
// start of its row of controls, empty here because the filters are off. The
// command dropdown is rendered into it (the SearchBar has no slot for one).
const ACTION_ROW_LEFT = '.sui-search-bar__action-row-left';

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
  // The command picked in the dropdown, and which of the find examples is the
  // placeholder (another one each time find is picked or sent).
  const [command, setCommand] = useState<KhalisAiCommandName>('ask');
  const [findExample, setFindExample] = useState(() =>
    Math.floor(Math.random() * FIND_EXAMPLES.length),
  );
  const fieldRef = useRef<HTMLDivElement>(null);
  const [commandSlot, setCommandSlot] = useState<Element | null>(null);
  // After every render, in case the SearchBar rebuilt its action row.
  useLayoutEffect(() => {
    setCommandSlot(fieldRef.current?.querySelector(ACTION_ROW_LEFT) ?? null);
  });

  const pickCommand = (next: KhalisAiCommandName) => {
    setCommand(next);
    if (next === 'find') setFindExample((current) => nextFindExample(current));
    // Back to the box, ready to type what the command needs.
    fieldRef.current?.querySelector('textarea')?.focus();
  };
  // The slash-command menu's highlighted option, and whether Escape closed it.
  const [activeCommand, setActiveCommand] = useState(0);
  const [commandMenuDismissed, setCommandMenuDismissed] = useState(false);

  // Small usage hint ("N% usage left"). Fetched read-only (no consume) on mount,
  // and refreshed shortly after asking a follow-up in place. Shown to everyone,
  // logged in or not: anonymous callers have their own daily token budget too,
  // so the percentage is just as meaningful for them.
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
      // Typing brings a dismissed command menu back, from its first option.
      setActiveCommand(0);
      setCommandMenuDismissed(false);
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

  // Explain is the one command that can be sent with nothing typed: in a chat
  // (where a shabad may be open beside it) that explains the open shabad.
  const canSendEmpty = command === 'explain' && Boolean(onSubmit);
  const canSend = (typed: string) => Boolean(typed.trim()) || canSendEmpty;

  const handleSearch = async (queryOverride?: string) => {
    const typed = queryOverride ?? query;
    // What was typed, with the dropdown's command applied (a command typed by
    // hand wins): "/find …", "/explain …", or the plain question for an ask.
    const activeQuery = composeQuestion(command, typed);
    // Block submitting while a turn is already streaming — no second question
    // (which would abort the in-flight one) until the current answer finishes.
    if (!canSend(typed) || !activeQuery || isSearching || busy) return;
    clickEvent({ action: ACTIONS.ASK_SUBMITTED, label: `query_length:${activeQuery.length},source:${source}` });
    if (command === 'find') setFindExample((current) => nextFindExample(current));

    // Follow-up in an existing chat: hand off in place (no navigation) and clear
    // the composer so it's ready for the next question.
    if (onSubmit) {
      onSubmit(activeQuery);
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

  // Slash commands: a "/" (and the start of a command name) opens a menu of
  // them above the input. Choosing one picks it in the dropdown and clears
  // the slash, ready for what the command needs; Escape closes the menu until
  // the text changes.
  const commandMenuId = useId();
  const commands = busy || commandMenuDismissed ? [] : matchingCommands(query);
  const isCommandMenuOpen = commands.length > 0;
  const activeIndex = Math.min(activeCommand, commands.length - 1);

  const selectCommand = (selected: KhalisAiCommand) => {
    clickEvent({ action: ACTIONS.ASK_COMMAND_SELECTED, label: selected.name });
    pickCommand(selected.name);
    setQuery('');
  };

  const example =
    command === 'find'
      ? FIND_EXAMPLES[findExample]
      : command === 'explain'
        ? onSubmit
          ? EXPLAIN_EXAMPLE_IN_CHAT
          : EXPLAIN_EXAMPLE
        : ASK_EXAMPLE;

  // Replaces the SearchBar's own textarea key handling (textareaProps are
  // spread after it), so its Enter-to-send is kept at the end.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isCommandMenuOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        setActiveCommand((activeIndex + step + commands.length) % commands.length);
        return;
      }
      if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
        e.preventDefault();
        selectCommand(commands[activeIndex]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setCommandMenuDismissed(true);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSearch();
    }
  };

  const quotaText =
    quota && Number.isFinite(quota.remaining) ? quotaHintText(quota) : null;

  return (
    <>
      <div className="ask-khalis-ai-field" ref={fieldRef}>
        {commandSlot &&
          createPortal(
            <SimpleSelect
              className="ask-khalis-ai__command"
              aria-label="Command"
              options={COMMAND_OPTIONS}
              value={command}
              onChange={(e) => {
                clickEvent({ action: ACTIONS.ASK_COMMAND_SELECTED, label: e.target.value });
                pickCommand(e.target.value as KhalisAiCommandName);
              }}
              variant="bordered"
              selectSize="sm"
              shape="pill"
              disabled={busy}
            />,
            commandSlot,
          )}
        {isCommandMenuOpen && (
          <KhalisAiCommandMenu
            id={commandMenuId}
            commands={commands}
            activeIndex={activeIndex}
            onSelect={selectCommand}
            onActivate={setActiveCommand}
          />
        )}
        <SearchBar
          // `ask-khalis-ai` opens the box two lines tall wherever the asker is
          // rendered — home page, search page, side panel — and `--empty` keeps
          // the end of the box bare until there is something to send, when the
          // enter key appears (see _search-page.scss).
          className={[
            'ask-khalis-ai',
            !canSend(query) && 'ask-khalis-ai--empty',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          variant="chat"
          wrapperVariant={wrapperVariant}
          values={{ query, source }}
          // Filters hidden for Khalis AI for now.
          // filters={filters}
          onChange={handleChange}
          onSearch={() => handleSearch()}
          // Voice input hidden for Khalis AI for now (see above).
          // onMicClick={!busy && speech.isSupported ? () => {
          //   clickEvent({ action: ACTIONS.ASK_VOICE_INPUT_STARTED, label: 'ask_tab' });
          //   speech.toggle();
          // } : undefined}
          // isRecording={speech.isListening}
          // stream={speech.stream}
          placeholder={busy ? 'Please wait for the current answer…' : example}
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
            onKeyDown: handleKeyDown,
            role: 'combobox',
            'aria-autocomplete': 'list',
            'aria-expanded': isCommandMenuOpen,
            'aria-controls': isCommandMenuOpen ? commandMenuId : undefined,
            'aria-activedescendant': isCommandMenuOpen
              ? commandOptionId(commandMenuId, commands[activeIndex])
              : undefined,
          }}
        />
      </div>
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
