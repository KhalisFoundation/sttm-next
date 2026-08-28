import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';

// ── Capture props passed to mocked SearchBarWithVoice ──────────────────

let mockCapturedProps: any = {};

// ── Mocks ──────────────────────────────────────────────────────────────

jest.mock('@/components/Search/SearchBarWithVoice', () => ({
  SearchBarWithVoice: (props: any) => {
    mockCapturedProps = props;
    return (
      <div data-testid="search-bar-voice" className={props.className}>
        <input
          data-testid="search-input"
          value={props.values?.query || ''}
          placeholder={props.placeholder}
          onChange={(e: any) => props.onChange?.({ ...props.values, query: e.target.value })}
        />
        {props.error && <div data-testid="voice-error" role="alert">{props.error}</div>}
        <button data-testid="mic-btn" onClick={props.onMicClick}>Mic</button>
        <button data-testid="search-btn" onClick={props.onSearch}>Search</button>
      </div>
    );
  },
}));

jest.mock('@/components/Search/SearchAutocomplete', () => {
  const R = require('react');
  return {
    SearchAutocomplete: R.forwardRef((_props: any, _ref: any) => (
      <div data-testid="autocomplete" />
    )),
  };
});

const mockRouterPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockRouterPush }),
}));

jest.mock('@/util', () => ({
  toSearchURL: jest.fn(({ query }: any) => `/search?q=${encodeURIComponent(query)}`),
  getShabadList: jest.fn(),
  reformatSearchTypes: jest.fn(() => []),
  clickEvent: jest.fn(),
  errorEvent: jest.fn(),
  startSearchFlow: jest.fn(),
  ACTIONS: {
    VOICE_INPUT_STARTED: 'voice_input_started',
    VOICE_INPUT_SUCCEEDED: 'voice_input_succeeded',
    VOICE_INPUT_FAILED: 'voice_input_failed',
  },
}));

jest.mock('@/constants', () => ({
  SEARCH_TYPES: {
    FIRST_LETTERS: 0,
    FIRST_LETTERS_ANYWHERE: 1,
    GURMUKHI_WORD: 2,
    ANG: 5,
    AUTO_DETECT: 8,
    ASK_A_QUESTION: 9,
  },
  SOURCES: { all: 'All Sources', G: 'SGGS' },
  SOURCES_WITH_ANG: { all: 'All Sources' },
  TYPES: [],
  SOURCE_WRITER_FILTER: {},
  PLACEHOLDERS: { 0: ['jpu jI swihb'] },
}));

import SearchBarGroup from '../SearchBarGroup';

// ── Helpers ────────────────────────────────────────────────────────────

const defaultProps = {
  query: '',
  type: 0,
  source: 'all',
  writer: 'all',
  writers: [],
  raag: 'all',
  raags: [],
  placeholder: 'Search...',
  isShowKeyboard: false,
  setQueryAs: jest.fn(() => jest.fn()),
  handleSearchSourceChange: jest.fn(),
  handleSearchTypeChange: jest.fn(),
  handleSearchWriterChange: jest.fn(),
  handleSearchRaagChange: jest.fn(),
  handleSubmit: jest.fn(),
  handleReset: jest.fn(),
  autoDetectGurmukhi: false,
};

const renderSearchBarGroup = (props: any = {}) => {
  const result = render(<SearchBarGroup {...defaultProps} {...props} />);
  return result;
};

// ── Tests ──────────────────────────────────────────────────────────────

describe('SearchBarGroup — voice supported/unsupported/denied', () => {
  afterEach(() => {
    jest.clearAllMocks();
    mockCapturedProps = {};
  });

  it('passes onTranscriptionResult and onTranscriptionError callbacks', () => {
    renderSearchBarGroup();

    expect(typeof mockCapturedProps.onTranscriptionResult).toBe('function');
    expect(typeof mockCapturedProps.onTranscriptionError).toBe('function');
  });

  it('renders mic button for voice input', () => {
    renderSearchBarGroup();
    expect(screen.getByTestId('mic-btn')).toBeInTheDocument();
  });

  it('does not show error by default (voice supported)', () => {
    renderSearchBarGroup();
    expect(screen.queryByTestId('voice-error')).not.toBeInTheDocument();
    expect(mockCapturedProps.error).toBeUndefined();
  });

  it('shows error when voice transcription fails', () => {
    renderSearchBarGroup();

    act(() => {
      mockCapturedProps.onTranscriptionError('Transcription failed');
    });

    expect(screen.getByTestId('voice-error')).toHaveTextContent('Transcription failed');
  });

  it('shows error when microphone access is denied', () => {
    renderSearchBarGroup();

    act(() => {
      mockCapturedProps.onTranscriptionError('Microphone access denied');
    });

    expect(screen.getByTestId('voice-error')).toHaveTextContent('Microphone access denied');
  });

  it('clears voice error on successful transcription', () => {
    renderSearchBarGroup();

    // Trigger error
    act(() => {
      mockCapturedProps.onTranscriptionError('Network error');
    });
    expect(screen.getByTestId('voice-error')).toBeInTheDocument();

    // Successful transcription clears it
    act(() => {
      mockCapturedProps.onTranscriptionResult({ ascii: 'test', unicode: 'test' });
    });
    expect(screen.queryByTestId('voice-error')).not.toBeInTheDocument();
  });

  it('clears voice error when user types', () => {
    renderSearchBarGroup();

    act(() => {
      mockCapturedProps.onTranscriptionError('Some error');
    });
    expect(screen.getByTestId('voice-error')).toBeInTheDocument();

    // User types — onChange fires
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'hello' } });
    expect(screen.queryByTestId('voice-error')).not.toBeInTheDocument();
  });

  it('clears voice error on search submit', () => {
    renderSearchBarGroup({ query: 'test query' });

    act(() => {
      mockCapturedProps.onTranscriptionError('Some error');
    });
    expect(screen.getByTestId('voice-error')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('search-btn'));
    expect(screen.queryByTestId('voice-error')).not.toBeInTheDocument();
  });

  it('renders without crashing when voice is unsupported (no callbacks invoked)', () => {
    renderSearchBarGroup();

    // Clicking mic does not crash
    fireEvent.click(screen.getByTestId('mic-btn'));
    expect(screen.getByTestId('search-bar-voice')).toBeInTheDocument();
  });
});

// ── Snapshot Tests ─────────────────────────────────────────────────────

describe('SearchBarGroup — snapshots', () => {
  afterEach(() => {
    jest.clearAllMocks();
    mockCapturedProps = {};
  });

  it('snapshot: default state', () => {
    const { container } = renderSearchBarGroup();
    expect(container).toMatchSnapshot();
  });

  it('snapshot: voice error state messaging', () => {
    const { container } = renderSearchBarGroup();

    act(() => {
      mockCapturedProps.onTranscriptionError('Microphone access denied. Please allow microphone permissions.');
    });

    expect(container).toMatchSnapshot();
  });

  it('snapshot: voice error cleared after typing', () => {
    const { container } = renderSearchBarGroup();

    act(() => {
      mockCapturedProps.onTranscriptionError('Network error');
    });
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'test' } });

    expect(container).toMatchSnapshot();
  });
});
