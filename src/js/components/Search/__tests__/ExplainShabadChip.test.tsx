import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

let mockPathname = '/shabad';
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }));

const mockExplainShabad = jest.fn();
let mockShabadData: any;
jest.mock('@/hooks/use-shabad-context', () => ({
  useShabadContext: () => ({ shabadData: mockShabadData, explainShabad: mockExplainShabad }),
}));
jest.mock('react-redux', () => ({ useDispatch: () => jest.fn() }));

let mockIsSmallScreen = false;
jest.mock('@khalisfoundation/sikhi-ui', () => ({
  PrimaryButton: ({ children, onClick }: any) => <button onClick={onClick}>{children}</button>,
  Icon: ({ name }: any) => <span data-testid={`icon-${name}`} />,
  useMediaQuery: () => mockIsSmallScreen,
}));

let mockLayout = 'split';
jest.mock('@/features/store/hooks', () => ({
  useAppSelector: (fn: any) => fn({ search: { khalisAiLayout: mockLayout } }),
}));
jest.mock('@/util/analytics', () => ({ clickEvent: jest.fn(), ACTIONS: {} }));

import { ExplainShabadChip } from '../ExplainShabadChip';

// The merged verse the reading pane produces: ai.ss carries the full translation.
const MERGED_VERSE = {
  verseId: 7,
  verse: { unicode: 'ਸਤਿਗੁਰ' },
  translation: { pu: { ss: { unicode: 'ਅਰਥ' } }, ai: { ss: 'Full English' } },
};

describe('ExplainShabadChip', () => {
  beforeEach(() => {
    mockPathname = '/shabad';
    mockLayout = 'split';
    mockIsSmallScreen = false;
    mockExplainShabad.mockClear();
    mockShabadData = { info: { shabadId: 189 }, gurbani: [MERGED_VERSE] };
  });

  it('offers the command in split view, where the Shabad is open beside the chat', () => {
    render(<ExplainShabadChip />);
    expect(screen.getByText('Explain this Shabad')).toBeInTheDocument();
    expect(screen.queryByText('Beta')).not.toBeInTheDocument();
  });

  it('hides in the full-width chat, where no Shabad is on screen', () => {
    mockLayout = 'full';
    render(<ExplainShabadChip />);
    expect(screen.queryByText('Explain this Shabad')).not.toBeInTheDocument();
  });

  it('hides on mobile, where the chat overlay covers the shabad (the actions menu offers it there)', () => {
    mockIsSmallScreen = true;
    render(<ExplainShabadChip />);
    expect(screen.queryByText('Explain this Shabad')).not.toBeInTheDocument();
    mockLayout = 'full';
    render(<ExplainShabadChip />);
    expect(screen.queryByText('Explain this Shabad')).not.toBeInTheDocument();
  });

  it('posts the explain turn with the shabad id, shown by its verse', () => {
    render(<ExplainShabadChip />);
    fireEvent.click(screen.getByText('Explain this Shabad'));
    expect(mockExplainShabad).toHaveBeenCalledWith(189, 'ਸਤਿਗੁਰ');
  });

  it('shows the highlighted verse, else the first past the headings', () => {
    const verses = [
      { verseId: 1, verse: { unicode: 'ਸੋਰਠਿ ਮਹਲਾ ੧ ਘਰੁ ੧ ਚਉਪਦੇ ॥' } },
      { verseId: 2, verse: { unicode: 'ਸਭਨਾ ਮਰਣਾ ਆਇਆ ਵੇਛੋੜਾ ਸਭਨਾਹ ॥' } },
      { verseId: 3, verse: { unicode: 'ਪੁਛਹੁ ਜਾਇ ਸਿਆਣਿਆ ਆਗੈ ਮਿਲਣੁ ਕਿਨਾਹ ॥' } },
    ];
    mockShabadData = { type: 'shabad', info: { shabadId: 2267 }, gurbani: verses };
    const { unmount } = render(<ExplainShabadChip />);
    fireEvent.click(screen.getByText('Explain this Shabad'));
    expect(mockExplainShabad).toHaveBeenLastCalledWith(2267, 'ਸਭਨਾ ਮਰਣਾ ਆਇਆ ਵੇਛੋੜਾ ਸਭਨਾਹ ॥');
    unmount();

    mockShabadData = { ...mockShabadData, highlight: 3 };
    render(<ExplainShabadChip />);
    fireEvent.click(screen.getByText('Explain this Shabad'));
    expect(mockExplainShabad).toHaveBeenLastCalledWith(2267, 'ਪੁਛਹੁ ਜਾਇ ਸਿਆਣਿਆ ਆਗੈ ਮਿਲਣੁ ਕਿਨਾਹ ॥');
  });

  it('hides before the shabad has loaded', () => {
    mockShabadData = null;
    render(<ExplainShabadChip />);
    expect(screen.queryByText('Explain this Shabad')).not.toBeInTheDocument();
  });

  it('hides on Sundar Gutka, where the id is a baniID rather than a shabad', () => {
    mockPathname = '/sundar-gutka/rehras-sahib';
    render(<ExplainShabadChip />);
    expect(screen.queryByText('Explain this Shabad')).not.toBeInTheDocument();
  });
});
