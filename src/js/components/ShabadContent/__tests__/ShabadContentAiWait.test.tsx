import React from 'react';
import { render, screen, act } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/shabad',
}));
jest.mock('react-hotkeys', () => ({
  GlobalHotKeys: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock('@khalisfoundation/sikhi-ui', () => ({ PrimaryButton: () => null }));
jest.mock('@/components/FootNav', () => () => null);
jest.mock('@/components/RelatedShabads', () => () => null);
jest.mock('@/components/ShabadNavArrows', () => ({
  ShabadNavArrowLeft: () => null,
  ShabadNavArrowRight: () => null,
}));
jest.mock('@/components/DeepDive/DeepDiveFrame', () =>
  function MockDeepDiveFrame({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
  });
jest.mock('../MultiPageBaani', () => ({ MultiPageBaani: () => <div data-testid="pages" /> }));
jest.mock('@/pages/Shabad/ShabadSkeleton', () =>
  function MockShabadSkeleton() {
    return <div data-testid="skeleton" />;
  });
jest.mock('../../../Shortcuts', () => ({ ViewerShortcuts: {}, ViewerShortcutHanders: {} }));
jest.mock('@/hooks', () => ({
  useShabadContext: () => ({
    setShabadData: jest.fn(),
    setReviewEligibility: jest.fn(),
    setTermAnnotationsPhase: jest.fn(),
  }),
}));

// Shows the AI English text each verse has, so a test can tell whether the
// shabad appeared before or after the merge.
jest.mock('@/components/Baani', () =>
  function MockBaani({ gurbani }: { gurbani: any[] }) {
    return (
      <div data-testid="baani">
        {gurbani.map((verse) => (
          <p key={verse.verseId}>{verse.translation?.ai?.ss?.trim() || 'no ai'}</p>
        ))}
      </div>
    );
  });

let mockEnglishSources: string[] = [];
jest.mock('@/features/store/hooks', () => ({
  useAppSelector: (select: (state: any) => any) =>
    select({
      englishTranslationLanguages: mockEnglishSources,
      translationLanguages: [],
      transliterationLanguages: [],
      steekLanguages: [],
      hindiTranslationLanguages: [],
    }),
}));

import ShabadContent from '../ShabadContent';

const gurbani = [
  { verseId: 1, translation: {} },
  { verseId: 2, translation: {} },
] as any[];
const info = { shabadId: 1 } as any;

const aiResponse = {
  verses: {
    1: [{ type: 'pss', translation_text: 'first verse in English' }],
    2: [{ type: 'pss', translation_text: 'second verse in English' }],
  },
};

let resolveFetch: (value: unknown) => void;
let rejectFetch: (error: Error) => void;

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('ShabadContent — waits for AI translations before showing the shabad', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    global.fetch = jest.fn(
      () =>
        new Promise((resolve, reject) => {
          resolveFetch = (data) => resolve({ json: () => Promise.resolve(data) });
          rejectFetch = reject;
        }),
    ) as any;
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the skeleton, then the shabad with its AI translation already in place', async () => {
    mockEnglishSources = ['sahib singh english'];
    render(<ShabadContent gurbani={gurbani} info={info} type="shabad" highlight={2} />);
    expect(screen.getByTestId('skeleton')).toBeInTheDocument();
    expect(screen.queryByTestId('baani')).not.toBeInTheDocument();

    resolveFetch(aiResponse);
    await flush();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
    expect(screen.getByText('second verse in English')).toBeInTheDocument();
    expect(screen.queryByText('no ai')).not.toBeInTheDocument();
  });

  it('shows the shabad without them if they take longer than 3 seconds', async () => {
    mockEnglishSources = ['sahib singh english'];
    render(<ShabadContent gurbani={gurbani} info={info} type="shabad" />);
    act(() => {
      jest.advanceTimersByTime(2999);
    });
    expect(screen.queryByTestId('baani')).not.toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.getByTestId('baani')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
  });

  it('shows the shabad if the request fails', async () => {
    mockEnglishSources = ['sahib singh english'];
    jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<ShabadContent gurbani={gurbani} info={info} type="shabad" />);
    rejectFetch(new Error('offline'));
    await flush();
    expect(screen.getByTestId('baani')).toBeInTheDocument();
  });

  it('does not wait when no AI English translation is selected', () => {
    mockEnglishSources = ['BaniDB'];
    render(<ShabadContent gurbani={gurbani} info={info} type="shabad" />);
    expect(screen.getByTestId('baani')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
  });

  it('does not hide ang pages while their translations load', () => {
    mockEnglishSources = ['sahib singh english'];
    const pages = [{ page: gurbani, source: { pageNo: 1, sourceId: 'G' } }] as any[];
    render(<ShabadContent pages={pages} isMultiPage info={info} type="ang" />);
    expect(screen.getByTestId('pages')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
  });
});
