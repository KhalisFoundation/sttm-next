import React from 'react';
import { render, fireEvent, screen, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

// ── Capture props passed to mocked SearchBarWithVoice ──────────────────

let mockCapturedProps: any = {};
let mockCapturedSpeechOptions: any = {};
const mockHistoryPush = jest.fn();
const mockReplace = jest.fn();
let mockSearchQuery = '';

// ── Mocks ──────────────────────────────────────────────────────────────

// FatehTabs: use require('react') inside factory to avoid out-of-scope error
jest.mock('@khalisfoundation/sikhi-ui', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires -- jest.mock factories are hoisted and may not reference out-of-scope imports; require is required here.
  const R = require('react');

  const injectTabProps = (node: any, props: any): any => {
    if (!R.isValidElement(node)) return node;
    if ((node as any).type === FatehTabListImpl) {
      return R.cloneElement(node as any, props);
    }
    // Recurse into wrapper elements (e.g. div.search-tab-header)
    if ((node as any).props?.children) {
      return R.cloneElement(node as any, {},
        ...R.Children.map((node as any).props.children, (c: any) => injectTabProps(c, props))
      );
    }
    return node;
  };

  const FatehTabsImpl = ({ children, index, onChange, className }: any) => {
    const childArray = R.Children.toArray(children);
    const tabList = childArray[0] ? injectTabProps(childArray[0], { index, onChange }) : null;
    const panels = childArray.slice(1);
    return (
      <div data-testid="fateh-tabs" className={className} data-index={index}>
        {tabList}
        {panels.map((child: any, i: number) =>
          i === index ? <div key={i} data-testid={`tab-panel-${i}`}>{child}</div> : null
        )}
      </div>
    );
  };

  const FatehTabListImpl = ({ children, index, onChange }: any) => {
    let tabIndex = 0;
    return (
      <div data-testid="fateh-tab-list" role="tablist">
        {R.Children.map(children, (child: any) => {
          if (child?.type === FatehTabImpl) {
            const currentIndex = tabIndex++;
            return R.cloneElement(child, {
              isActive: currentIndex === index,
              onClick: () => onChange(currentIndex),
            });
          }
          return child;
        })}
      </div>
    );
  };

  const FatehTabImpl = ({ children, isActive, onClick }: any) => (
    <button role="tab" aria-selected={isActive} data-testid="fateh-tab" onClick={onClick}>
      {children}
    </button>
  );

  const FatehTabPanelImpl = ({ children }: any) => <>{children}</>;

  const DoodleLogoImpl = ({ className }: any) => <div data-testid="doodle-logo" className={className} />;

  const IconImpl = ({ name, size }: any) => <span data-testid={`icon-${name}`} data-size={size} />;

  const BoxImpl = ({ children, className, variant }: any) => (
    <div data-testid="box" data-variant={variant} className={className}>{children}</div>
  );

  const PrimaryButtonImpl = ({ children, className, onClick, ...rest }: any) => (
    <button className={className} onClick={onClick} {...rest}>{children}</button>
  );

  const CloseButtonImpl = ({ className, onClick, label = 'Close' }: any) => (
    <button aria-label={label} className={className} onClick={onClick} />
  );

  const SearchBarImpl = (props: any) => {
    mockCapturedProps = props;
    return (
      <div data-testid="ask-search-bar" data-variant={props.variant} className={props.className}>
        <textarea
          data-testid="ask-input"
          value={props.values?.query || ''}
          placeholder={props.placeholder}
          onChange={(e: any) => props.onChange?.({ ...props.values, query: e.target.value })}
        />
        {/* A `left` filter shows as a dropdown in the box whether or not
            enableFilters is set — the persona picker rides on that. */}
        {props.filters?.persona && (
          <select
            data-testid="filter-persona"
            aria-label="Persona"
            value={props.values?.persona}
            onChange={(e: any) => props.onChange?.({ ...props.values, persona: e.target.value })}
          >
            {props.filters.persona.options.map((o: any) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        )}
        {props.enableFilters && props.filters && (
          <div data-testid="ask-filters">
            <select data-testid="filter-source" value={props.values?.source}>
              {(props.filters.source?.options ?? props.filters.source)?.map((o: any) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <select data-testid="filter-writer" value={props.values?.writer}>
              {(props.filters.writer?.options ?? props.filters.writer)?.map((o: any) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        )}
        <button type="button" data-testid="mic-btn" onClick={props.onMicClick}>Mic</button>
        <button type="button" data-testid="ask-submit" onClick={props.onSearch}>Search</button>
      </div>
    );
  };

  const useSpeechRecognitionImpl = (options: any) => {
    mockCapturedSpeechOptions = options;
    return {
      isListening: false,
      isSupported: true,
      stream: null,
      start: jest.fn(),
      stop: jest.fn(),
      toggle: jest.fn(),
    };
  };

  return {
    FatehTabs: FatehTabsImpl,
    FatehTabList: FatehTabListImpl,
    FatehTab: FatehTabImpl,
    FatehTabPanel: FatehTabPanelImpl,
    DoodleLogo: DoodleLogoImpl,
    Icon: IconImpl,
    SearchBar: SearchBarImpl,
    Box: BoxImpl,
    PrimaryButton: PrimaryButtonImpl,
    CloseButton: CloseButtonImpl,
    useSpeechRecognition: useSpeechRecognitionImpl,
  };
});

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockHistoryPush, replace: mockReplace }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(mockSearchQuery),
}));

jest.mock('@/components/Search/SearchForm', () => {
  const MockSearchForm = ({ children }: any) => (
    <>
      {children({
        query: '',
        type: 0,
        source: 'all',
        writer: 'all',
        writers: [],
        raag: 'all',
        raags: [],
        action: '/search',
        placeholder: 'Search...',
        isShowKeyboard: false,
        setQueryAs: jest.fn(),
        handleSearchSourceChange: jest.fn(),
        handleSubmit: jest.fn(),
        handleSearchTypeChange: jest.fn(),
        handleSearchWriterChange: jest.fn(),
        handleSearchRaagChange: jest.fn(),
        handleReset: jest.fn(),
        autoDetectGurmukhi: jest.fn(),
      })}
    </>
  );
  return MockSearchForm;
});

jest.mock('@/components/Search/SearchBarGroup', () => {
  const SearchBarGroup = () => <div data-testid="search-bar-group">Search Gurbani Panel</div>;
  return SearchBarGroup;
});

jest.mock('@/util', () => ({
  toSearchURL: jest.fn(({ query, type, source, writer, raag }: any) =>
    `/search?q=${encodeURIComponent(query)}&type=${type}&source=${source}&writer=${writer}&raag=${raag || 'all'}`
  ),
  getWriterList: jest.fn(() => Promise.resolve([])),
  getRaagList: jest.fn(() => Promise.resolve([{ raagID: 'all', raagEnglish: 'All Raags' }])),
}));

jest.mock('@/util/analytics', () => ({
  pageView: jest.fn(),
  clickEvent: jest.fn(),
  errorEvent: jest.fn(),
  ACTIONS: {
    ASK_TAB_SELECTED: 'ask_tab_selected',
    ASK_SUBMITTED: 'ask_submitted',
    ASK_VOICE_INPUT_STARTED: 'ask_voice_input_started',
    ASK_VOICE_INPUT_SUCCEEDED: 'ask_voice_input_succeeded',
    ASK_VOICE_INPUT_FAILED: 'ask_voice_input_failed',
  },
}));

jest.mock('@/constants', () => ({
  SEARCH_TYPES: {
    FIRST_LETTERS: 0,
    ANG: 5,
    AUTO_DETECT: 8,
    ASK_A_QUESTION: 9,
  },
  SOURCES: { all: 'All Sources', G: 'SGGS' },
  SOURCES_WITH_ANG: { all: 'All Sources', G: 'SGGS' },
  TYPES: [],
  SOURCE_WRITER_FILTER: {},
}));

jest.mock('@/features/search/searchSlice', () => ({
  setSearchTabIndex: jest.fn((i: number) => ({ type: 'search/setSearchTabIndex', payload: i })),
}));

// Shortcuts — not under test
jest.mock('../Shortcuts', () => ({
  Shortcuts: () => <div data-testid="shortcuts" />,
}));

// Sync hook — not under test
jest.mock('@/components/HomepageBackgroundFab', () => ({
  __esModule: true,
  default: () => null,
  HomepageBackgroundEffect: () => null,
}));

// The composer reads the login state to decide whether to show the daily
// allowance; these snapshots are of an anonymous visitor.
jest.mock('@/hooks/use-get-user', () => ({
  useGetUser: () => ({ user: null, isLoading: false }),
}));

jest.mock('@/hooks/use-sync-shortcuts', () => ({
  useSyncShortcuts: jest.fn(),
}));

// Prevent doodle fetch from failing
global.fetch = jest.fn(() =>
  Promise.resolve({ json: () => Promise.resolve({ rows: [] }) })
) as jest.Mock;

// ── Helpers ────────────────────────────────────────────────────────────

import Home from '../index';

const mockStore = configureStore([]);

const defaultState = {
  search: { searchTabIndex: 0 },
  shortcuts: { enabledIds: [], customShabads: [], customBaanis: [] },
  showMultiViewPanel: false,
};

const renderHome = (searchTabIndex = 0) => {
  const store = mockStore({ ...defaultState, search: { searchTabIndex } });
  store.dispatch = jest.fn(store.dispatch);
  const result = render(
    <Provider store={store}>
      <Home history={{ push: mockHistoryPush }} />
    </Provider>
  );
  return { ...result, store };
};

// ── Tests ──────────────────────────────────────────────────────────────

describe('Home — tab switching shows correct UI', () => {
  afterEach(() => {
    jest.clearAllMocks();
    mockCapturedProps = {};
    mockSearchQuery = '';
  });

  it('shows Search Gurbani panel when tab 0 is active', () => {
    renderHome(0);
    expect(screen.getByTestId('search-bar-group')).toBeInTheDocument();
    expect(screen.queryByTestId('ask-search-bar')).not.toBeInTheDocument();
  });

  it('shows Ask Khalis AI panel when tab 1 is active', async () => {
    await act(async () => {
      renderHome(1);
    });
    expect(screen.getByTestId('ask-search-bar')).toBeInTheDocument();
    expect(screen.queryByTestId('search-bar-group')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Ask Khalis AI Beta/i })).toBeInTheDocument();
  });

  it('dispatches setSearchTabIndex(1) when clicking Ask Khalis AI tab', () => {
    const { store } = renderHome(0);
    const tabs = screen.getAllByTestId('fateh-tab');
    fireEvent.click(tabs[1]);
    expect(store.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'search/setSearchTabIndex', payload: 1 })
    );
  });

  it('dispatches setSearchTabIndex(0) when clicking Search Gurbani tab', async () => {
    let store: any;
    await act(async () => {
      ({ store } = renderHome(1));
    });
    const tabs = screen.getAllByTestId('fateh-tab');
    fireEvent.click(tabs[0]);
    expect(store.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'search/setSearchTabIndex', payload: 0 })
    );
  });

  // The tab is never saved — not in storage, not in the URL — so every load of
  // the homepage lands on the search form.
  it('opens on Search Gurbani, resetting a tab left on Ask Khalis AI', async () => {
    let store: any;
    await act(async () => {
      ({ store } = renderHome(1));
    });
    expect(store.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'search/setSearchTabIndex', payload: 0 })
    );
  });

  // The ?mode=khalis-ai deep-link opens Ask Khalis AI; a bare homepage still
  // resets to Search (covered by the test above).
  it('opens on Ask Khalis AI when the URL carries ?mode=khalis-ai', async () => {
    mockSearchQuery = 'mode=khalis-ai';
    let store: any;
    await act(async () => {
      ({ store } = renderHome(0));
    });
    expect(store.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'search/setSearchTabIndex', payload: 1 })
    );
  });

  it('syncs the URL to ?mode=khalis-ai when switching to Ask Khalis AI, and back to / for Search', () => {
    renderHome(0);
    fireEvent.click(screen.getAllByTestId('fateh-tab')[1]);
    expect(mockReplace).toHaveBeenCalledWith('/?mode=khalis-ai', { scroll: false });
    fireEvent.click(screen.getAllByTestId('fateh-tab')[0]);
    expect(mockReplace).toHaveBeenCalledWith('/', { scroll: false });
  });
});

describe('Home — submit triggers request with filters', () => {
  afterEach(() => {
    jest.clearAllMocks();
    mockCapturedProps = {};
    mockSearchQuery = '';
  });

  it('calls router.push with shabad URL including type=9 on submit', async () => {
    // Mock fetch to handle both doodle and chatbot API calls
    global.fetch = jest.fn((url: string) => {
      if (typeof url === 'string' && url.includes('search/?query=')) {
        return Promise.resolve({
          json: () => Promise.resolve({
            results: [
              { Payload: { ShabadID: '123', VerseID: '456', SourceID: 'G', WriterID: 1, RaagID: 1 } },
            ],
          }),
        });
      }
      // Default: doodle fetch
      return Promise.resolve({ json: () => Promise.resolve({ rows: [] }) });
    }) as jest.Mock;

    await act(async () => {
      renderHome(1);
    });

    const input = screen.getByTestId('ask-input');
    fireEvent.change(input, { target: { value: 'What is naam?' } });

    await act(async () => {
      fireEvent.click(screen.getByTestId('ask-submit'));
    });

    await waitFor(() => {
      expect(mockHistoryPush).toHaveBeenCalledWith(
        expect.stringContaining('/shabad?')
      );
      expect(mockHistoryPush).toHaveBeenCalledWith(
        expect.stringContaining('q=What%20is%20naam%3F')
      );
      expect(mockHistoryPush).toHaveBeenCalledWith(
        expect.stringContaining('type=9')
      );
    });
  });

  it('passes the chat variant to SearchBarWithVoice with only the persona filter', async () => {
    await act(async () => {
      renderHome(1);
    });

    // The source / writer / raag filters are hidden for Khalis AI for now;
    // the persona is the box's one filter, always shown (a `left` filter).
    expect(mockCapturedProps.enableFilters).toBeUndefined();
    expect(Object.keys(mockCapturedProps.filters)).toEqual(['persona']);
    expect(mockCapturedProps.filters.persona.position).toBe('left');
    expect(mockCapturedProps.variant).toBe('chat');
    expect(mockCapturedProps.values).toEqual(
      expect.objectContaining({ source: 'all', persona: 'default' })
    );
  });

  it('offers the persona in the box and keeps the choice for the next question', async () => {
    await act(async () => {
      renderHome(1);
    });
    const persona = screen.getByTestId('filter-persona') as HTMLSelectElement;
    expect(Array.from(persona.options).map((o) => o.textContent)).toEqual([
      'Default',
      'New to Sikhi',
      'Kids',
    ]);
    await act(async () => {
      fireEvent.change(persona, { target: { value: 'child' } });
    });
    expect(mockCapturedProps.values.persona).toBe('child');
    expect(window.localStorage.getItem('khalis-ai:persona')).toBe('child');
    // Not left behind for the other tests, whose snapshots show the default.
    window.localStorage.removeItem('khalis-ai:persona');
  });
});

describe('Home — empty submission prevented', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('does not navigate via AskKhalisAI onSearch when query is empty', async () => {
    await act(async () => {
      renderHome(1);
    });

    fireEvent.click(screen.getByTestId('ask-submit'));
    expect(mockHistoryPush).not.toHaveBeenCalled();
  });

  it('does not navigate via AskKhalisAI onSearch when query is only whitespace', async () => {
    await act(async () => {
      renderHome(1);
    });

    fireEvent.change(screen.getByTestId('ask-input'), { target: { value: '   ' } });
    fireEvent.click(screen.getByTestId('ask-submit'));
    expect(mockHistoryPush).not.toHaveBeenCalled();
  });

  it('does not navigate via form submit when query is empty', () => {
    renderHome(0);

    const form = screen.getByTestId('fateh-tabs').closest('form')!;
    fireEvent.submit(form);
    expect(mockHistoryPush).not.toHaveBeenCalled();
  });
});

// Voice input is hidden for Khalis AI for now (see AskKhalisAI): the composer
// offers no mic and never starts the speech hook.
describe('Home — voice input hidden', () => {
  afterEach(() => {
    jest.clearAllMocks();
    mockCapturedProps = {};
    mockCapturedSpeechOptions = {};
    mockSearchQuery = '';
  });

  it('offers no mic on the Ask Khalis AI tab', async () => {
    await act(async () => {
      renderHome(1);
    });

    expect(mockCapturedProps.onMicClick).toBeUndefined();
    expect(mockCapturedProps.isRecording).toBeUndefined();
    expect(mockCapturedSpeechOptions.onResult).toBeUndefined();
  });

  it('keeps the send key hidden until something is typed', async () => {
    await act(async () => {
      renderHome(1);
    });
    expect(mockCapturedProps.className).toContain('ask-khalis-ai--empty');

    act(() => {
      mockCapturedProps.onChange({ query: 'what is naam' });
    });
    expect(mockCapturedProps.className).not.toContain('ask-khalis-ai--empty');

    // Whitespace alone is nothing to send.
    act(() => {
      mockCapturedProps.onChange({ query: '   ' });
    });
    expect(mockCapturedProps.className).toContain('ask-khalis-ai--empty');
  });
});

// ── Visual / Snapshot Tests ────────────────────────────────────────────

describe('Home — snapshots', () => {
  afterEach(() => {
    jest.clearAllMocks();
    mockCapturedProps = {};
    mockSearchQuery = '';
  });

  it('snapshot: Search tab active', () => {
    const { container } = renderHome(0);
    expect(container).toMatchSnapshot();
  });

  it('snapshot: Ask Khalis AI tab active', async () => {
    let container: HTMLElement;
    await act(async () => {
      ({ container } = renderHome(1));
    });
    expect(container!).toMatchSnapshot();
  });

  it('snapshot: Ask Khalis AI with filters selected', async () => {
    let container: HTMLElement;
    await act(async () => {
      ({ container } = renderHome(1));
    });

    // Change source filter
    act(() => {
      mockCapturedProps.onChange({ ...mockCapturedProps.values, source: 'G' });
    });
    // Change writer filter
    act(() => {
      mockCapturedProps.onChange({ ...mockCapturedProps.values, writer: '4' });
    });

    expect(container!).toMatchSnapshot();
  });

  it('snapshot: Ask Khalis AI with voice error state', async () => {
    let container: HTMLElement;
    await act(async () => {
      ({ container } = renderHome(1));
    });

    // Simulate a voice error by calling onTranscriptionError
    act(() => {
      mockCapturedProps.onTranscriptionError?.('Microphone access denied.');
    });

    expect(container!).toMatchSnapshot();
  });

  it('snapshot: long question text layout', async () => {
    let container: HTMLElement;
    await act(async () => {
      ({ container } = renderHome(1));
    });

    const longText =
      'What does Guru Nanak Dev Ji say about the importance of meditation and remembering ' +
      'Waheguru in daily life, especially during the early morning hours of Amrit Vela, and how ' +
      'can one incorporate these teachings into a modern lifestyle while maintaining the spiritual ' +
      'discipline described in Japji Sahib?';

    fireEvent.change(screen.getByTestId('ask-input'), { target: { value: longText } });

    expect(container!).toMatchSnapshot();
  });
});
