import React, { useEffect, useRef, useCallback } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useSelector, useDispatch } from 'react-redux';
import { useRouter, useSearchParams } from 'next/navigation';
import { ROUTES } from '@/routes';
import { useScrollLock, useMediaQuery, PrimaryButton, Icon } from '@khalisfoundation/sikhi-ui';
import { setSearchTabIndex } from '@/features/search/searchSlice';
import { setSearchPanelOpen } from '@/features/actions';
import { SEARCH_TYPES } from '@/constants';
import { KHALIS_AI_DISCLAIMER } from '@/constants/khalis-ai';
import { AskKhalisAI } from './AskKhalisAI';
import SearchForm, { type SearchFormRenderProps } from './SearchForm';
import { useShabadContext } from '@/hooks';
import { clickEvent, ACTIONS } from '@/util/analytics';
import {
  DEFAULT_SEARCH_SOURCE,
  DEFAULT_SEARCH_TYPE,
  DEFAULT_SEARCH_WRITER,
  DEFAULT_SEARCH_RAAG,
} from '@/constants';
import { turnAnnouncement } from '@/util/ai-turn-notice';
import { ExplainShabadChip } from './ExplainShabadChip';
import { SidePanelSearchContent } from './SidePanelSearchContent';
import { AITurn } from './KhalisAiChat/AITurn';

// Kept importable from here, where it used to live.
export { SidePanelSearchContent };

interface SearchSidePanelProps {
  defaultQuery?: string;
}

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
