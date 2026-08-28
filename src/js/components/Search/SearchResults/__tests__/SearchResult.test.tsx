import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => '/',
}));

jest.mock('next/link', () => {
  return ({ children, href, ...props }: any) => (
    <a href={href} {...props}>{children}</a>
  );
});

const mockAddToMultiView = jest.fn();
const mockRemoveFromMultiView = jest.fn();
const mockIsShabadInMultiView = jest.fn().mockReturnValue(false);
const mockRemoveFavourite = { mutate: jest.fn() };

jest.mock('@/hooks', () => ({
  useMultiView: () => ({
    addShabadToMultiView: mockAddToMultiView,
    removeShabadFromMultiView: mockRemoveFromMultiView,
    isShabadInMultiView: mockIsShabadInMultiView,
  }),
  useFavourite: () => ({
    removeFavourite: mockRemoveFavourite,
  }),
  useGetUser: () => ({ user: null }),
}));

jest.mock('@sikhi-ui/core', () => ({
  ShabadCard: ({ text, actions }: any) => (
    <div data-testid="shabad-card" data-unicode={text?.unicode}>
      {actions && <div data-testid="shabad-card-actions">{actions}</div>}
    </div>
  ),
  Icon: ({ name }: any) => <span data-testid={`icon-${name}`} />,
  PrimaryButton: ({ children, onClick, 'aria-label': label }: any) => (
    <button onClick={onClick} aria-label={label} data-testid={`btn-${label}`}>{children}</button>
  ),
}));

jest.mock('@/util', () => ({
  toShabadURL: jest.fn(() => '/shabad?id=1'),
  multiviewFormattedShabad: jest.fn((s: any) => ({
    verseId: s.verseId,
    shabadId: s.shabadId || s.shabadid,
    verse: s.verse?.unicode || '',
    url: `/shabad?id=${s.shabadId || s.shabadid}`,
  })),
  getQueryParams: jest.fn(() => ({ source: 'all', writer: 'all' })),
  toAngURL: jest.fn(() => '/ang?ang=1&source=G'),
  trackEvent: jest.fn(),
  ACTIONS: jest.requireActual('@/util').ACTIONS,
}));

jest.mock('@/util/api/shabad', () => ({
  getAng: jest.fn(() => 1),
  getSource: jest.fn(() => 'Sri Guru Granth Sahib Ji'),
  getSourceId: jest.fn(() => 'G'),
  getUnicodeVerse: jest.fn(() => 'ੴ ਸਤਿ ਨਾਮੁ'),
  getGurmukhiVerse: jest.fn(() => '<> siq nwmu'),
  getWriter: jest.fn(() => ({ english: 'Guru Nanak Dev Ji' })),
  getWriterId: jest.fn(() => 1),
  translationMap: { english: jest.fn(() => 'One Universal Creator') },
  transliterationMap: { english: jest.fn(() => 'ik oankaar sat naam') },
}));

import SearchResult from '../SearchResult';

const mockStore = configureStore([]);

const defaultState = {
  transliterationLanguages: ['english'],
  translationLanguages: ['english'],
  larivaarAssist: false,
  larivaar: false,
  unicode: true,
  fontSize: 1.5,
  fontFamily: 'inherit',
  lineHeight: 2,
  translationFontSize: 1,
  transliterationFontSize: 1,
};

const mockShabad = {
  verseId: 1,
  shabadId: 1,
  verse: { unicode: 'ੴ ਸਤਿ ਨਾਮੁ', gurmukhi: '<> siq nwmu' },
  source: { sourceId: 'G', english: 'Sri Guru Granth Sahib Ji' },
  writer: { writerId: 1, english: 'Guru Nanak Dev Ji' },
  pageNo: 1,
  translation: { en: { bdb: 'One Universal Creator' } },
  transliteration: { en: 'ik oankaar' },
};

const renderSearchResult = (props = {}, stateOverrides = {}) => {
  const store = mockStore({ ...defaultState, ...stateOverrides });
  return render(
    <Provider store={store}>
      <SearchResult
        shabad={mockShabad}
        q="siq"
        type={0}
        source="all"
        {...props}
      />
    </Provider>
  );
};

describe('SearchResult', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsShabadInMultiView.mockReturnValue(false);
  });

  it('renders ShabadCard with correct text', () => {
    renderSearchResult();
    expect(screen.getByTestId('shabad-card')).toBeInTheDocument();
    expect(screen.getByTestId('shabad-card')).toHaveAttribute('data-unicode', 'ੴ ਸਤਿ ਨਾਮੁ');
  });

  it('renders link to shabad URL', () => {
    renderSearchResult();
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/shabad?id=1');
    expect(link).toHaveClass('search-result__link');
  });

  it('renders multiview add button', () => {
    renderSearchResult();
    expect(screen.getByTestId('btn-Add to multiview')).toBeInTheDocument();
  });

  it('clicking add to multiview calls addShabadToMultiView', () => {
    renderSearchResult();
    fireEvent.click(screen.getByTestId('btn-Add to multiview'));
    expect(mockAddToMultiView).toHaveBeenCalled();
  });

  it('shows remove icon when shabad is in multiview', () => {
    mockIsShabadInMultiView.mockReturnValue(true);
    renderSearchResult();
    expect(screen.getByTestId('btn-Remove from multiview')).toBeInTheDocument();
  });

  it('clicking remove from multiview calls removeShabadFromMultiView', () => {
    mockIsShabadInMultiView.mockReturnValue(true);
    renderSearchResult();
    fireEvent.click(screen.getByTestId('btn-Remove from multiview'));
    expect(mockRemoveFromMultiView).toHaveBeenCalled();
  });

  it('hides favourite button on non-favourites page', () => {
    renderSearchResult();
    expect(screen.queryByTestId('btn-Remove favourite')).not.toBeInTheDocument();
  });
});
