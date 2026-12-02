import React from 'react';
import { render, screen, act } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/shabad',
}));

jest.mock('@/features/store/hooks', () => ({
  useAppSelector: (select: (state: any) => any) =>
    select({ translationLanguages: [], transliterationLanguages: [], lineHeight: 1.5 }),
}));

const mockGetShabadList = jest.fn();
jest.mock('@/util', () => ({
  ...jest.requireActual('@/util'),
  getShabadList: (...args: any[]) => mockGetShabadList(...args),
}));

// The bar's submit is the only thing these tests press.
let mockBarProps: any = {};
jest.mock('../SearchBarGroup', () => ({
  __esModule: true,
  default: (props: any) => {
    mockBarProps = props;
    return null;
  },
}));

import { SidePanelSearchContent } from '../SearchSidePanel';
import { SEARCH_TYPES } from '@/constants';

const DELAY = 400;

const renderPanel = (query: string, type: number = SEARCH_TYPES.FIRST_LETTERS) => {
  const props = (q: string, t: number) =>
    ({
      searchFormProps: { query: q, type: t, source: 'all', writer: 'all', raag: 'all', handleSubmit: jest.fn() } as any,
      currentShabadId: '1',
      currentHighlight: '',
      showFiltersDefault: false,
    });
  const view = render(<SidePanelSearchContent {...props(query, type)} />);
  return {
    typeQuery: (q: string, t: number = type) => view.rerender(<SidePanelSearchContent {...props(q, t)} />),
  };
};

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

describe('SidePanelSearchContent — results update as you type', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockGetShabadList.mockReset().mockResolvedValue([]);
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('searches once typing pauses, with the latest query', async () => {
    const { typeQuery } = renderPanel('');
    typeQuery('hj');
    typeQuery('hjr');
    typeQuery('hjrs');
    act(() => {
      jest.advanceTimersByTime(DELAY - 1);
    });
    expect(mockGetShabadList).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    await flush();
    expect(mockGetShabadList).toHaveBeenCalledTimes(1);
    expect(mockGetShabadList.mock.calls[0][0]).toBe('hjrs');
  });

  it('keeps updating past the first two letters', async () => {
    const { typeQuery } = renderPanel('');
    typeQuery('hj');
    act(() => {
      jest.advanceTimersByTime(DELAY);
    });
    await flush();
    typeQuery('hjrs');
    act(() => {
      jest.advanceTimersByTime(DELAY);
    });
    await flush();
    expect(mockGetShabadList.mock.calls.map((c) => c[0])).toEqual(['hj', 'hjrs']);
  });

  it('searches at once when the panel opens with a query', async () => {
    renderPanel('hjrs');
    await flush();
    expect(mockGetShabadList).toHaveBeenCalledTimes(1);
  });

  it('searches at once on submit, without a second search after the pause', async () => {
    const { typeQuery } = renderPanel('');
    typeQuery('hjrs');
    act(() => {
      mockBarProps.handleSubmit();
    });
    await flush();
    act(() => {
      jest.advanceTimersByTime(DELAY);
    });
    await flush();
    expect(mockGetShabadList).toHaveBeenCalledTimes(1);
  });

  it('clears "Searching..." when the query becomes too short mid-search', async () => {
    mockGetShabadList.mockReturnValue(new Promise(() => {}));
    const { typeQuery } = renderPanel('');
    typeQuery('hj');
    act(() => {
      jest.advanceTimersByTime(DELAY);
    });
    expect(screen.getByText('Searching...')).toBeInTheDocument();

    typeQuery('h');
    act(() => {
      jest.advanceTimersByTime(DELAY);
    });
    expect(screen.queryByText('Searching...')).not.toBeInTheDocument();
  });

  it('does not look up a question while it is typed', async () => {
    const { typeQuery } = renderPanel('', SEARCH_TYPES.ASK_A_QUESTION);
    typeQuery('what is seva');
    act(() => {
      jest.advanceTimersByTime(DELAY);
    });
    await flush();
    expect(mockGetShabadList).not.toHaveBeenCalled();
  });
});
