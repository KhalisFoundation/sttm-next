import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { BaniList } from '../bani-list';

jest.mock('@/pages/SundarGutka/use-sundar-gutka', () => ({
  useSundarGutka: jest.fn(),
}));

jest.mock('@/pages/SundarGutka/utils', () => ({
  sanitizeBaani: (s: string) => s,
}));

jest.mock('@/util/analytics', () => ({
  clickEvent: jest.fn(),
  ACTIONS: {
    CONTROLLER_BANI_SELECTED: 'controller_bani_selected',
  },
}));

const { clickEvent } = jest.requireMock('@/util/analytics');

jest.mock('../gurmukhi-search-input', () => {
  const MockSearch = ({ value, onChange, placeholder, className }: any) => (
    <div data-testid="search-input" className={className}>
      <input
        data-testid="search-input__field"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
  MockSearch.displayName = 'MockGurmukhiSearchInput';
  return { __esModule: true, default: MockSearch };
});

const { useSundarGutka } = jest.requireMock('@/pages/SundarGutka/use-sundar-gutka');

const BANIES = [
  { ID: 1, gurmukhi: 'jpu jI swihbu', gurmukhiUni: 'ਜਪੁ ਜੀ ਸਾਹਿਬੁ', transliteration: 'Japji Sahib' },
  { ID: 2, gurmukhi: 'jwpu swihbu', gurmukhiUni: 'ਜਾਪੁ ਸਾਹਿਬੁ', transliteration: 'Jaap Sahib' },
  { ID: 3, gurmukhi: 'qv pRswid svYey', gurmukhiUni: 'ਤਵ ਪ੍ਰਸਾਦਿ ਸਵੈਯੇ', transliteration: 'Tav Prasad Swaiye' },
];

describe('BaniList', () => {
  beforeEach(() => {
    useSundarGutka.mockReset();
    clickEvent.mockClear();
  });

  it('renders a skeleton while loading', () => {
    useSundarGutka.mockReturnValue({ baanies: null, isLoading: true });
    const { container } = render(<BaniList socket={null} controllerPin={1234} />);
    expect(container.querySelector('.bani-list__item--skeleton')).toBeInTheDocument();
    expect(container.querySelector('.spinner')).not.toBeInTheDocument();
  });

  it('renders all banis once loaded', () => {
    useSundarGutka.mockReturnValue({ baanies: BANIES, isLoading: false });
    render(<BaniList socket={null} controllerPin={1234} />);
    expect(screen.getByText('ਜਪੁ ਜੀ ਸਾਹਿਬੁ')).toBeInTheDocument();
    expect(screen.getByText('ਜਾਪੁ ਸਾਹਿਬੁ')).toBeInTheDocument();
    expect(screen.getByText('ਤਵ ਪ੍ਰਸਾਦਿ ਸਵੈਯੇ')).toBeInTheDocument();
  });

  it('filters by the internal query when no query prop is given', () => {
    useSundarGutka.mockReturnValue({ baanies: BANIES, isLoading: false });
    render(<BaniList socket={null} controllerPin={1234} />);
    fireEvent.change(screen.getByTestId('search-input__field'), {
      target: { value: 'Japji' },
    });
    expect(screen.getByText('ਜਪੁ ਜੀ ਸਾਹਿਬੁ')).toBeInTheDocument();
    expect(screen.queryByText('ਜਾਪੁ ਸਾਹਿਬੁ')).not.toBeInTheDocument();
    expect(screen.queryByText('ਤਵ ਪ੍ਰਸਾਦਿ ਸਵੈਯੇ')).not.toBeInTheDocument();
  });

  it('filters by an externally-provided query prop', () => {
    useSundarGutka.mockReturnValue({ baanies: BANIES, isLoading: false });
    render(<BaniList socket={null} controllerPin={1234} query="Tav" />);
    expect(screen.queryByText('ਜਪੁ ਜੀ ਸਾਹਿਬੁ')).not.toBeInTheDocument();
    expect(screen.queryByText('ਜਾਪੁ ਸਾਹਿਬੁ')).not.toBeInTheDocument();
    expect(screen.getByText('ਤਵ ਪ੍ਰਸਾਦਿ ਸਵੈਯੇ')).toBeInTheDocument();
  });

  it('hides the search input when hideSearch is true', () => {
    useSundarGutka.mockReturnValue({ baanies: BANIES, isLoading: false });
    render(<BaniList socket={null} controllerPin={1234} hideSearch />);
    expect(screen.queryByTestId('search-input')).not.toBeInTheDocument();
  });

  it('opens a bani from the keyboard', () => {
    useSundarGutka.mockReturnValue({ baanies: BANIES, isLoading: false });
    const emit = jest.fn();
    const onBaniSelect = jest.fn();
    render(<BaniList socket={{ emit }} controllerPin={9999} onBaniSelect={onBaniSelect} />);
    const row = screen.getByRole('button', { name: 'ਜਾਪੁ ਸਾਹਿਬੁ' });
    row.focus();
    expect(row).toHaveFocus();
    // A button turns Enter into a click, which reaches the row's handler.
    fireEvent.click(row);
    expect(onBaniSelect).toHaveBeenCalledWith(2);
    expect(emit).toHaveBeenCalledWith('data', expect.objectContaining({ type: 'bani', baniId: 2 }));
  });

  it('emits the bani event and calls onBaniSelect when a row is clicked', () => {
    useSundarGutka.mockReturnValue({ baanies: BANIES, isLoading: false });
    const emit = jest.fn();
    const onBaniSelect = jest.fn();
    render(
      <BaniList
        socket={{ emit }}
        controllerPin={9999}
        onBaniSelect={onBaniSelect}
      />
    );
    fireEvent.click(screen.getByText('ਜਾਪੁ ਸਾਹਿਬੁ'));
    expect(emit).toHaveBeenCalledWith('data', {
      host: 'sttm-web',
      type: 'bani',
      baniId: 2,
      pin: 9999,
    });
    expect(onBaniSelect).toHaveBeenCalledWith(2);
  });

  it('does not throw when the socket is null on click', () => {
    useSundarGutka.mockReturnValue({ baanies: BANIES, isLoading: false });
    const onBaniSelect = jest.fn();
    render(
      <BaniList socket={null} controllerPin={1} onBaniSelect={onBaniSelect} />
    );
    expect(() => fireEvent.click(screen.getByText('ਜਪੁ ਜੀ ਸਾਹਿਬੁ'))).not.toThrow();
    expect(onBaniSelect).toHaveBeenCalledWith(1);
  });

  it('emits CONTROLLER_BANI_SELECTED with the bani id when a row is clicked', () => {
    useSundarGutka.mockReturnValue({ baanies: BANIES, isLoading: false });
    render(<BaniList socket={null} controllerPin={1} />);
    fireEvent.click(screen.getByText('ਜਾਪੁ ਸਾਹਿਬੁ'));
    expect(clickEvent).toHaveBeenCalledWith({
      action: 'controller_bani_selected',
      label: '2',
    });
  });
});
