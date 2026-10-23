import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

interface SkeletonMockProps {
  className?: string;
  variant?: string;
}

let mockUserLoading = true;
let mockFavourites: Array<{ shabadId: number }> = [];
const mockApiClient = jest.fn();

jest.mock('@/hooks', () => ({
  useFavourite: () => ({ favourites: mockFavourites }),
  useGetUser: () => ({ isLoading: mockUserLoading }),
}));

jest.mock('react-redux', () => ({
  // GenericError (now rendered by this page's not-found/error paths) is connected.
  connect: () => (component: unknown) => component,
  useSelector: (selector: (state: Record<string, unknown>) => unknown) => selector({}),
}));

jest.mock('@sttm/banidb', () => ({
  buildApiUrl: () => '/api/shabads',
}));

jest.mock('@/util/api-client', () => ({
  apiClient: (...args: unknown[]) => mockApiClient(...args),
}));

jest.mock('@/util', () => ({
  isKeyExists: jest.fn(),
}));

jest.mock('../../utils/convert-api-data-to-favorite-shabad', () => jest.fn());
jest.mock('../../utils/getFormattedFavShabads', () => jest.fn());
jest.mock('@/components/Search/SearchResults/SearchResult', () => () => null);
jest.mock('../FavouriteBaniCard', () => () => null);

jest.mock('@khalisfoundation/sikhi-ui', () => ({
  Skeleton: ({ className, variant = 'text' }: SkeletonMockProps) => (
    <div
      aria-hidden="true"
      className={className}
      data-testid="skeleton"
      data-variant={variant}
    />
  ),
}));

import FavouriteShabads from '../FavouriteShabad';

describe('Favourite Shabads loading states', () => {
  beforeEach(() => {
    mockUserLoading = true;
    mockFavourites = [];
    mockApiClient.mockReset();
  });

  it('renders result-shaped skeletons while user data loads', () => {
    const { container } = render(<FavouriteShabads />);

    expect(screen.getByRole('status', { name: 'Loading favourite Shabads' }))
      .toHaveAttribute('aria-busy', 'true');
    expect(container.querySelector('.spinner')).not.toBeInTheDocument();
    expect(container.querySelectorAll('.search-results-skeleton__item')).toHaveLength(6);
  });

  it('keeps the page heading visible while favourite Shabads load', () => {
    mockUserLoading = false;
    mockFavourites = [{ shabadId: 1 }];
    mockApiClient.mockReturnValue(new Promise(() => undefined));

    const { container } = render(<FavouriteShabads />);

    expect(screen.getByRole('heading', { name: 'Favourite Shabads' }))
      .toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading favourite Shabads' }))
      .toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('Loading Shabads...')).not.toBeInTheDocument();
    expect(container.querySelectorAll('.search-results-skeleton__item')).toHaveLength(6);
  });
});
