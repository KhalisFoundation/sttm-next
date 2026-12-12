// Copy copies what the reader shows. On a Sundar Gutka bani that means only
// the verses in the chosen bani length.
import React, { useEffect } from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { act, render } from '@testing-library/react';
import { SG_BAANI_SGPC } from '@/constants/baanis';
import { ShabadProvider, useShabadContext } from '../use-shabad-context';

let mockPathname = '/sundar-gutka/japji-sahib';
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }));

const mockCopy = jest.fn<Promise<void>, [string]>(() => Promise.resolve());
jest.mock('@/util', () => ({
  getShabadId: () => 1,
  getSourceId: () => 'G',
  getAng: () => 1,
  showToast: jest.fn(),
  copyToClipboard: (text: string) => mockCopy(text),
  clickEvent: jest.fn(),
  errorEvent: jest.fn(),
  ACTIONS: {},
}));

// Each verse copies as its id, so the test reads which verses were copied.
jest.mock('@/util/shabad/verse-copy', () => ({
  buildVerseBlock: (verse: { verseId: number }) => String(verse.verseId),
}));

jest.mock('@/hooks/use-khalis-ai-turn', () => ({
  useKhalisAiConversation: () => ({
    turns: [],
    currentTurn: null,
    hydrated: true,
    ask: jest.fn(),
    start: jest.fn(),
    reset: jest.fn(),
    explain: jest.fn(),
    regenerate: jest.fn(),
    rate: jest.fn(),
    answerInstead: jest.fn(),
  }),
}));

// Verse 2 is only in the longer versions of the bani.
const VERSES = [
  { verseId: 1, existsSGPC: 1 },
  { verseId: 2, existsSGPC: 0 },
  { verseId: 3, existsSGPC: 1 },
];

let copyAll: () => void = () => {};
const Reader = () => {
  const { setShabadData, handleCopyAll } = useShabadContext();
  useEffect(() => {
    setShabadData({ gurbani: VERSES } as never);
  }, [setShabadData]);
  copyAll = handleCopyAll;
  return null;
};

const renderReader = (sgBaaniLength: string | null) => {
  const store = configureStore({
    reducer: {
      translationLanguages: (s: string[] = []) => s,
      transliterationLanguages: (s: string[] = []) => s,
      englishTranslationLanguages: (s: string[] = []) => s,
      hindiTranslationLanguages: (s: string[] = []) => s,
      steekLanguages: (s: string[] = []) => s,
      sgBaaniLength: (s: string | null = sgBaaniLength) => s,
    },
  });
  render(
    <Provider store={store}>
      <ShabadProvider>
        <Reader />
      </ShabadProvider>
    </Provider>,
  );
};

describe('Copy on a Sundar Gutka bani', () => {
  beforeEach(() => mockCopy.mockClear());

  it('copies only the verses in the chosen bani length', async () => {
    mockPathname = '/sundar-gutka/japji-sahib';
    renderReader(SG_BAANI_SGPC);
    await act(async () => copyAll());
    expect(mockCopy).toHaveBeenCalledWith('1\n\n3');
  });

  it('copies every verse when no bani length is chosen', async () => {
    mockPathname = '/sundar-gutka/japji-sahib';
    renderReader(null);
    await act(async () => copyAll());
    expect(mockCopy).toHaveBeenCalledWith('1\n\n2\n\n3');
  });

  it('copies every verse outside Sundar Gutka', async () => {
    mockPathname = '/shabad';
    renderReader(SG_BAANI_SGPC);
    await act(async () => copyAll());
    expect(mockCopy).toHaveBeenCalledWith('1\n\n2\n\n3');
  });
});
