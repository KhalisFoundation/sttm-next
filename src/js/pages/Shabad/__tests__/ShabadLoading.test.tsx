import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

interface SikhiPrimitiveMockProps {
  className?: string;
  variant?: string;
}

let mockPageLoaderResult: { data?: unknown; loading: boolean } = {
  loading: true,
};
let mockIsRephrasedTranslationLoading = false;
let mockCurrentTurn: any = null;
const mockBuildApiUrl = jest.fn(() => '/v2/shabads/1');
const mockRouterReplace = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockRouterReplace }),
  useSearchParams: () => new URLSearchParams('type=9&q=Initial%20question&id=1'),
}));

jest.mock('@khalisfoundation/sikhi-ui', () => ({
  Divider: ({ className, variant }: SikhiPrimitiveMockProps) => (
    <div className={className} data-testid="divider" data-variant={variant} />
  ),
  Skeleton: ({ className, variant = 'text' }: SikhiPrimitiveMockProps) => (
    <div
      aria-hidden="true"
      className={className}
      data-testid="skeleton"
      data-variant={variant}
    />
  ),
}));

jest.mock('@sttm/banidb', () => ({
  buildApiUrl: (options: unknown) => mockBuildApiUrl(options),
}));

jest.mock('react-redux', () => ({
  // GenericError (now rendered by this page's not-found/error paths) is connected.
  connect: () => (component: unknown) => component,
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ larivaarAssist: false, visraams: false }),
}));

jest.mock('../../PageLoader', () => ({
  __esModule: true,
  default: ({ children }: { children: (result: typeof mockPageLoaderResult) => React.ReactNode }) =>
    children(mockPageLoaderResult),
}));

jest.mock('@/hooks', () => ({
  useShabadContext: () => ({
    isRephrasedTranslationLoading: mockIsRephrasedTranslationLoading,
    setRephrasedTranslation: jest.fn(),
    setRephrasedTranslationLoading: jest.fn(),
    conversation: [],
    currentTurn: mockCurrentTurn,
    conversationHydrated: false,
    startConversation: jest.fn(),
    askFollowUp: jest.fn(),
    resetConversation: jest.fn(),
  }),
}));

jest.mock('../../../components/Banner/Banner', () => function MockBanner() {
  return null;
});

jest.mock('../../../components/ShabadContent', () => function MockShabadContent() {
  return <div data-testid="shabad-content" />;
});

jest.mock('../../../components/ShabadContent/ListOfShabads', () =>
  function MockListOfShabads() {
    return <div data-testid="list-of-shabads" />;
  }
);

jest.mock('../../../util/analytics', () => ({
  pageView: jest.fn(),
}));

jest.mock('../../../util', () => ({
  isKeyExists: (value: object, key: string) => key in value,
  toShabadURL: () => '/shabad?id=1',
}));

jest.mock('../../../constants', () => ({
  SEARCH_TYPES: { ASK_A_QUESTION: 9 },
}));

import { SEARCH_TYPES } from '../../../constants';
import Shabad from '../index';

describe('Shabad loading state', () => {
  beforeEach(() => {
    mockPageLoaderResult = { loading: true };
    mockIsRephrasedTranslationLoading = false;
    mockCurrentTurn = null;
    mockBuildApiUrl.mockClear();
    mockRouterReplace.mockClear();
  });

  it('renders an accessible verse skeleton instead of the API spinner', () => {
    const { container } = render(<Shabad random={false} highlight="" id="1" />);

    const status = screen.getByRole('status', { name: 'Loading Shabad' });

    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelector('.spinner')).not.toBeInTheDocument();
    expect(container.querySelectorAll('.shabad-skeleton__verse')).toHaveLength(6);
    expect(screen.getAllByTestId('skeleton')).toHaveLength(18);
  });

  it('represents every requested Shabad while a multi-Shabad result loads', () => {
    const { container } = render(<Shabad random={false} highlight="" id="1,2" />);

    expect(screen.getByRole('status', { name: 'Loading 2 Shabads' })).toBeInTheDocument();
    expect(container.querySelectorAll('.shabad-skeleton__group')).toHaveLength(2);
    expect(container.querySelectorAll('.shabad-skeleton__verse')).toHaveLength(12);
    expect(screen.getAllByTestId('skeleton')).toHaveLength(36);
    expect(screen.getAllByTestId('divider')).toHaveLength(1);
  });

  it('bounds visual placeholders for a very large multi-Shabad request', () => {
    const ids = Array.from({ length: 10 }, (_, index) => index + 1).join(',');
    const { container } = render(<Shabad random={false} highlight="" id={ids} />);

    expect(screen.getByRole('status', { name: 'Loading 10 Shabads' })).toBeInTheDocument();
    expect(container.querySelectorAll('.shabad-skeleton__group')).toHaveLength(3);
    expect(container.querySelectorAll('.shabad-skeleton__verse')).toHaveLength(18);
    expect(screen.getAllByTestId('skeleton')).toHaveLength(54);
    expect(screen.getAllByTestId('divider')).toHaveLength(2);
  });

  it('uses the same blocking skeleton while an Ask AI translation is prepared', () => {
    mockPageLoaderResult = { data: {}, loading: false };
    mockIsRephrasedTranslationLoading = true;

    const { container } = render(
      <Shabad
        random={false}
        highlight="1"
        id="1"
        type={`${SEARCH_TYPES.ASK_A_QUESTION}`}
      />
    );

    expect(screen.getByRole('status', { name: 'Loading Shabad' })).toBeInTheDocument();
    expect(container.querySelector('.spinner')).not.toBeInTheDocument();
  });

  it('transitions from the loading skeleton to a resolved single Shabad', () => {
    const { rerender } = render(<Shabad random={false} highlight="" id="1" />);

    mockPageLoaderResult = {
      data: { navigation: {}, shabadInfo: {}, verses: [] },
      loading: false,
    };
    rerender(<Shabad random={false} highlight="" id="1" />);

    expect(screen.queryByRole('status', { name: 'Loading Shabad' })).not.toBeInTheDocument();
    expect(screen.getByTestId('shabad-content')).toBeInTheDocument();
  });

  it('keeps the resolved multi-Shabad branch intact', () => {
    mockPageLoaderResult = {
      data: { shabadIds: [1, 2], shabads: [] },
      loading: false,
    };

    render(<Shabad random={false} highlight="" id="1,2" />);

    expect(screen.queryByRole('status', { name: 'Loading 2 Shabads' })).not.toBeInTheDocument();
    expect(screen.getByTestId('list-of-shabads')).toBeInTheDocument();
  });

  it('keeps the Shabad in the URL on mount, even when the newest turn chose another', () => {
    // A reload on — or a navigation to — an earlier turn's Shabad opened from
    // the chat: the pane must stay on it rather than snap to the newest turn.
    mockCurrentTurn = {
      id: 'turn-2',
      question: 'A follow-up',
      status: 'answered',
      selectedShabadId: '2',
      answer: 'Answer',
    };

    render(
      <Shabad
        random={false}
        highlight=""
        id="1"
        q="Initial question"
        type="9"
      />
    );

    expect(mockBuildApiUrl).toHaveBeenCalledWith(
      expect.objectContaining({ id: '1' })
    );
    expect(mockRouterReplace).not.toHaveBeenCalled();
  });

  it('follows a newly resolved turn to its Shabad, dropping a pinned highlight', () => {
    mockCurrentTurn = {
      id: 'turn-1',
      question: 'Initial question',
      status: 'answered',
      selectedShabadId: '1',
      answer: 'Answer',
    };
    const { rerender } = render(
      <Shabad random={false} highlight="" id="1" q="Initial question" type="9" />
    );
    expect(mockRouterReplace).not.toHaveBeenCalled();

    mockCurrentTurn = {
      id: 'turn-2',
      question: 'A follow-up',
      status: 'answered',
      selectedShabadId: '2',
      answer: 'Answer',
    };
    rerender(
      <Shabad random={false} highlight="" id="1" q="Initial question" type="9" />
    );

    expect(mockRouterReplace).toHaveBeenCalledWith(
      '/shabad?type=9&q=Initial+question&id=2',
      { scroll: false }
    );
  });

  it('follows the first turn when the URL has no Shabad yet', () => {
    mockCurrentTurn = {
      id: 'turn-1',
      question: 'Initial question',
      status: 'answered',
      selectedShabadId: '2',
      answer: 'Answer',
    };

    render(<Shabad random={false} highlight="" id="" q="Initial question" type="9" />);

    expect(mockRouterReplace).toHaveBeenCalledWith(
      '/shabad?type=9&q=Initial+question&id=2',
      { scroll: false }
    );
  });
});
