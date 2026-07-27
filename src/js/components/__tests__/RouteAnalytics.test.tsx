import React from 'react';
import { render } from '@testing-library/react';

const mockTrackPageView = jest.fn();
jest.mock('@/util/analytics', () => ({
  trackPageView: (path: string) => mockTrackPageView(path),
}));

let mockPathname = '/';
let mockSearch = '';
jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

import RouteAnalytics from '../RouteAnalytics';

describe('RouteAnalytics', () => {
  beforeEach(() => {
    mockTrackPageView.mockClear();
    mockPathname = '/';
    mockSearch = '';
  });

  it('fires a pageview with the current path', () => {
    render(<RouteAnalytics />);
    expect(mockTrackPageView).toHaveBeenCalledWith('/');
  });

  it('appends the query string when present', () => {
    mockPathname = '/shabad';
    mockSearch = 'id=1&highlight=2';
    render(<RouteAnalytics />);
    expect(mockTrackPageView).toHaveBeenCalledWith('/shabad?id=1&highlight=2');
  });
});
