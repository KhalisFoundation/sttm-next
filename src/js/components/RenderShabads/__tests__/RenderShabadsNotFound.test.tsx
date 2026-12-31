// A bani that can't be found says so, instead of crashing the reader.
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

let mockFetchState: { data: unknown; loading: boolean; error: unknown } = {
  data: null,
  loading: false,
  error: null,
};

jest.mock('next/navigation', () => ({ usePathname: () => '/sundar-gutka/not-a-bani' }));

jest.mock('../../Fetch', () => ({
  __esModule: true,
  default: ({ children }: { children: (s: typeof mockFetchState) => React.ReactNode }) =>
    children(mockFetchState),
}));

jest.mock('../../ShabadContent', () => ({
  __esModule: true,
  default: () => <div data-testid="shabad-content" />,
}));

jest.mock('@/components/GenericError', () => ({
  __esModule: true,
  BalpreetSingh: 'Balpreet Singh',
  default: ({ title }: { title: string }) => <div role="alert">{title}</div>,
}));

jest.mock('../../../util/analytics', () => ({ pageView: jest.fn() }));
jest.mock('../utils', () => ({
  getBaaniUrl: () => '/api/banis/1',
  getGurbani: () => [],
  getPageView: () => '/reader',
  getRouteValue: () => 1,
}));

import { TEXTS } from '@/constants/texts';
import { RenderShabads } from '../RenderShabads';

describe('Sundar Gutka reader: a bani that is not there', () => {
  beforeEach(() => {
    window.scrollTo = jest.fn();
  });

  it('says the bani was not found when the name matches no bani', () => {
    mockFetchState = { data: { error: 'not found' }, loading: false, error: null };
    render(<RenderShabads sundarGutkaBaaniId={undefined} />);
    expect(screen.getByRole('alert')).toHaveTextContent(TEXTS.BAANI_NOT_FOUND);
  });

  it('says the bani was not found when the request fails', () => {
    mockFetchState = { data: null, loading: false, error: new Error('offline') };
    render(<RenderShabads sundarGutkaBaaniId={4} />);
    expect(screen.getByRole('alert')).toHaveTextContent(TEXTS.BAANI_NOT_FOUND);
  });

  it('says the bani was not found when the answer has no verses', () => {
    mockFetchState = { data: { baniInfo: {} }, loading: false, error: null };
    render(<RenderShabads sundarGutkaBaaniId={4} />);
    expect(screen.getByRole('alert')).toHaveTextContent(TEXTS.BAANI_NOT_FOUND);
  });

  it('shows the bani when it loads', () => {
    mockFetchState = { data: { baniInfo: {}, verses: [] }, loading: false, error: null };
    render(<RenderShabads sundarGutkaBaaniId={4} />);
    expect(screen.getByTestId('shabad-content')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
