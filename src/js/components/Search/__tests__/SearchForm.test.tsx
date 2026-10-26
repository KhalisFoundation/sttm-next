import React from 'react';
import { render, screen, act } from '@testing-library/react';
import '@testing-library/jest-dom';

// ── Mocks ──────────────────────────────────────────────────────────────

jest.mock('@/util', () => ({
  getNumberFromLocalStorage: jest.fn(),
  getBooleanFromLocalStorage: jest.fn(),
  readLocalStorage: jest.requireActual('@/util/localstorage').readLocalStorage,
  writeLocalStorage: jest.requireActual('@/util/localstorage').writeLocalStorage,
  removeLocalStorage: jest.requireActual('@/util/localstorage').removeLocalStorage,
  clickEvent: jest.fn(),
  errorEvent: jest.fn(),
  ACTIONS: {
    SEARCH_TYPE: 'search_type', SEARCH_SOURCE: 'search_source', SEARCH_QUERY: 'search_query',
    SEARCH_WRITER: 'search_writer', SEARCH_RAAG: 'search-raag', GURMUKHI_KEYBOARD: 'gurmukhi_keyboard',
    FILTERS_CHANGED: 'filters_changed', FILTERS_CLEARED: 'filters_cleared',
    FILTER_LIST_UNAVAILABLE: 'filter_list_unavailable',
  },
  getWriterList: jest.fn(() => Promise.resolve([])),
  getRaagList: jest.fn(() => Promise.resolve([])),
}));

import { getNumberFromLocalStorage, getBooleanFromLocalStorage } from '@/util';

const mockGetNumber = getNumberFromLocalStorage as jest.Mock;
const mockGetBoolean = getBooleanFromLocalStorage as jest.Mock;

// Constants need to be available for SearchForm's imports
jest.mock('@/constants', () => {
  const SEARCH_TYPES = {
    FIRST_LETTERS: 0,
    FIRST_LETTERS_ANYWHERE: 1,
    GURMUKHI_WORD: 2,
    ENGLISH_WORD: 3,
    ROMANIZED: 4,
    ANG: 5,
    MAIN_LETTERS: 6,
    ROMANIZED_FIRST_LETTERS_ANYWHERE: 7,
    AUTO_DETECT: 8,
    ASK_A_QUESTION: 9,
  };
  return {
    TYPES: { 0: 'First Letters (Start)', 1: 'First Letters (Anywhere)', 2: 'Gurmukhi Word', 3: 'English Word', 4: 'Romanized', 5: 'Ang', 6: 'Main Letters', 7: 'Romanized First Letters (Anywhere)', 8: 'Auto Detect', 9: 'Ask a Question' },
    SOURCES: { all: 'All Sources', G: 'Guru Granth Sahib', D: 'Dasam Granth' },
    SOURCES_WITH_ANG: { G: 'Guru Granth Sahib', D: 'Dasam Granth', B: 'Bhai Gurdas', A: 'Amrit Keertan', S: 'S', N: 'N' },
    toSearchSource: jest.requireActual('@/constants/misc').toSearchSource,
    toSearchType: jest.requireActual('@/constants/misc').toSearchType,
    LOCAL_STORAGE_KEY_FOR_SEARCH_SOURCE: 'searchSource',
    LOCAL_STORAGE_KEY_FOR_SEARCH_TYPE: 'searchType',
    LOCAL_STORAGE_KEY_FOR_SEARCH_WRITER: 'searchWriter',
    LOCAL_STORAGE_KEY_FOR_SEARCH_RAAG: 'searchRaag',
    LOCAL_STORAGE_KEY_FOR_AUTO_DETECT_GURMUKHI: 'autoDetectGurmukhi',
    PLACEHOLDERS: {
      0: ['jpu jI swihb'],
      1: ['jpu jI swihb'],
      2: ['siqgur'],
      3: ['glory'],
      4: ['satgur prasad'],
      5: ['1'],
      6: ['jsjb'],
      7: ['satgur'],
      8: [
        { type: 'gurmukhi', placeholders: ['jpu jI swihb', 'siqgur pRswid'] },
        { type: 'english', placeholders: ['japji sahib', 'grace of guru'] },
      ],
      9: ['What is the meaning of Japji Sahib?'],
    },
    DEFAULT_SEARCH_TYPE: SEARCH_TYPES.FIRST_LETTERS,
    DEFAULT_SEARCH_SOURCE: 'all',
    DEFAULT_SEARCH_WRITER: 'all',
    DEFAULT_SEARCH_WRITERS: [],
    DEFAULT_SEARCH_RAAG: 'all',
    DEFAULT_SEARCH_RAAGS: [],
    SEARCH_TYPES,
    SEARCH_TYPES_NOT_ALLOWED_KEYS: {
      [SEARCH_TYPES.MAIN_LETTERS]: ['W', 'y', 'Y', 'w', 'O', 'o', 'u', 'i', 'I', 'U', 'N', 'H', 'R', 'M'],
      [SEARCH_TYPES.ROMANIZED_FIRST_LETTERS_ANYWHERE]: [],
    },
  };
});

import SearchForm from '../SearchForm';

// ── Helpers ────────────────────────────────────────────────────────────

let capturedRenderProps: any = {};

const renderSearchForm = (props: any = {}) => {
  const result = render(
    <SearchForm {...props}>
      {(renderProps: any) => {
        capturedRenderProps = renderProps;
        return (
          <div data-testid="search-form-child">
            <span data-testid="type">{renderProps.type}</span>
            <span data-testid="source">{renderProps.source}</span>
            <span data-testid="writer">{renderProps.writer}</span>
            <span data-testid="raag">{renderProps.raag}</span>
            <span data-testid="autoDetect">{String(renderProps.autoDetectGurmukhi)}</span>
          </div>
        );
      }}
    </SearchForm>
  );
  return result;
};

// ── Tests ──────────────────────────────────────────────────────────────

describe('SearchForm — search type persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    mockGetNumber.mockReset();
    mockGetBoolean.mockReset();
    capturedRenderProps = {};
  });

  it('restores search type from localStorage', () => {
    mockGetNumber.mockReturnValue(4); // ROMANIZED
    mockGetBoolean.mockReturnValue(false);

    renderSearchForm();

    expect(mockGetNumber).toHaveBeenCalledWith('searchType', 0);
    expect(screen.getByTestId('type').textContent).toBe('4');
  });

  it('falls back to default (FIRST_LETTERS = 0) when nothing saved', () => {
    mockGetNumber.mockReturnValue(0);
    mockGetBoolean.mockReturnValue(false);

    renderSearchForm();

    expect(screen.getByTestId('type').textContent).toBe('0');
  });

  it('uses defaultType prop over localStorage value', () => {
    mockGetNumber.mockReturnValue(4);
    mockGetBoolean.mockReturnValue(false);

    renderSearchForm({ defaultType: 3 }); // ENGLISH_WORD

    expect(screen.getByTestId('type').textContent).toBe('3');
  });

  it('saves search type to localStorage on change', async () => {
    mockGetNumber.mockReturnValue(0);
    mockGetBoolean.mockReturnValue(false);

    renderSearchForm();

    await act(async () => {
      capturedRenderProps.handleSearchTypeChange({
        currentTarget: { value: '5' },
      });
      // Allow setState + promise chain
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(localStorage.getItem('searchType')).toBe('5');
  });
});

describe('SearchForm — filter persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    mockGetNumber.mockReset();
    mockGetBoolean.mockReset();
    capturedRenderProps = {};
    mockGetNumber.mockReturnValue(0);
    mockGetBoolean.mockReturnValue(false);
  });

  it('restores source from localStorage', () => {
    localStorage.setItem('searchSource', 'G');

    renderSearchForm();

    expect(screen.getByTestId('source').textContent).toBe('G');
  });

  it('drops a saved source the filter no longer offers', () => {
    localStorage.setItem('searchSource', 'A');

    renderSearchForm();

    expect(screen.getByTestId('source').textContent).toBe('all');
  });

  it('restores writer from localStorage', () => {
    localStorage.setItem('searchWriter', '47');

    renderSearchForm();

    expect(screen.getByTestId('writer').textContent).toBe('47');
  });

  it('restores raag from localStorage', () => {
    localStorage.setItem('searchRaag', '12');

    renderSearchForm();

    expect(screen.getByTestId('raag').textContent).toBe('12');
  });

  it('falls back to "all" for source/writer/raag when nothing saved', () => {
    renderSearchForm();

    expect(screen.getByTestId('source').textContent).toBe('all');
    expect(screen.getByTestId('writer').textContent).toBe('all');
    expect(screen.getByTestId('raag').textContent).toBe('all');
  });

  it('saves source to localStorage on change', () => {
    renderSearchForm();

    act(() => {
      capturedRenderProps.handleSearchSourceChange({
        target: { value: 'D' },
      });
    });

    expect(localStorage.getItem('searchSource')).toBe('D');
  });

  it('saves writer to localStorage on change', () => {
    renderSearchForm();

    act(() => {
      capturedRenderProps.handleSearchWriterChange({
        target: { value: '22' },
      });
    });

    expect(localStorage.getItem('searchWriter')).toBe('22');
  });

  it('saves raag to localStorage on change', () => {
    renderSearchForm();

    act(() => {
      capturedRenderProps.handleSearchRaagChange({
        target: { value: '5' },
      });
    });

    expect(localStorage.getItem('searchRaag')).toBe('5');
  });

  it('reset clears writer and raag from localStorage', () => {
    localStorage.setItem('searchWriter', '47');
    localStorage.setItem('searchRaag', '12');

    renderSearchForm();

    act(() => {
      capturedRenderProps.handleReset({ preventDefault: jest.fn() });
    });

    expect(localStorage.getItem('searchWriter')).toBeNull();
    expect(localStorage.getItem('searchRaag')).toBeNull();
  });
});

describe('SearchForm — search uses query + type + filters', () => {
  beforeEach(() => {
    localStorage.clear();
    mockGetNumber.mockReset();
    mockGetBoolean.mockReset();
    capturedRenderProps = {};
    mockGetNumber.mockReturnValue(0);
    mockGetBoolean.mockReturnValue(false);
  });

  it('render props include all search params (query, type, source, writer, raag)', () => {
    localStorage.setItem('searchSource', 'G');
    localStorage.setItem('searchWriter', '47');
    localStorage.setItem('searchRaag', '12');
    mockGetNumber.mockReturnValue(2); // GURMUKHI_WORD

    renderSearchForm({ defaultQuery: 'siqgur' });

    expect(capturedRenderProps.query).toBe('siqgur');
    expect(capturedRenderProps.type).toBe(2);
    expect(capturedRenderProps.source).toBe('G');
    expect(capturedRenderProps.writer).toBe('47');
    expect(capturedRenderProps.raag).toBe('12');
  });

  it('autoDetectGurmukhi is restored from localStorage', () => {
    mockGetBoolean.mockReturnValue(true);

    renderSearchForm();

    expect(mockGetBoolean).toHaveBeenCalledWith('autoDetectGurmukhi', false);
    expect(screen.getByTestId('autoDetect').textContent).toBe('true');
  });

  it('saves autoDetectGurmukhi to localStorage on toggle', () => {
    mockGetBoolean.mockReturnValue(false);

    renderSearchForm();

    act(() => {
      capturedRenderProps.handleAutoDetectGurmukhiToggle();
    });

    expect(localStorage.getItem('autoDetectGurmukhi')).toBe('true');
  });
});

// ── Snapshot Tests ─────────────────────────────────────────────────────

describe('SearchForm — snapshots', () => {
  beforeEach(() => {
    localStorage.clear();
    mockGetNumber.mockReset();
    mockGetBoolean.mockReset();
    capturedRenderProps = {};
  });

  it('snapshot: default state (no saved values)', () => {
    mockGetNumber.mockReturnValue(0);
    mockGetBoolean.mockReturnValue(false);

    const { container } = renderSearchForm();

    expect(container).toMatchSnapshot();
  });

  it('snapshot: long search type label (Romanized First Letters Anywhere)', () => {
    mockGetNumber.mockReturnValue(7); // ROMANIZED_FIRST_LETTERS_ANYWHERE
    mockGetBoolean.mockReturnValue(false);

    const { container } = renderSearchForm();

    expect(container).toMatchSnapshot();
  });

  it('snapshot: multiple filters selected', () => {
    mockGetNumber.mockReturnValue(2); // GURMUKHI_WORD
    mockGetBoolean.mockReturnValue(false);
    localStorage.setItem('searchSource', 'G');
    localStorage.setItem('searchWriter', '47');
    localStorage.setItem('searchRaag', '12');

    const { container } = renderSearchForm();

    expect(container).toMatchSnapshot();
  });
});
