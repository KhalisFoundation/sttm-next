import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

// Uses the real sikhi-ui search bar: what matters is the attribute that
// reaches the <input> the phone keyboard reads.
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

import SearchBarGroup from '../SearchBarGroup';
import { SEARCH_TYPES } from '@/constants';

// jsdom has no matchMedia, which the real search bar reads on mount.
beforeAll(() => {
  window.matchMedia = ((media: string) => ({
    matches: false,
    media,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia;
});

const renderSearchBar = (type: number, query: string) =>
  render(
    <SearchBarGroup
      query={query}
      type={type}
      source="all"
      writer="all"
      writers={[]}
      raag="all"
      raags={[]}
      placeholder="Search"
      isShowKeyboard={false}
      setQueryAs={() => () => undefined}
      handleSearchSourceChange={jest.fn()}
      handleSearchTypeChange={jest.fn()}
      handleSearchWriterChange={jest.fn()}
      handleSearchRaagChange={jest.fn()}
      handleSubmit={jest.fn()}
      handleReset={jest.fn()}
      autoDetectGurmukhi={false}
      disableDropdown
    />
  );

describe('SearchBarGroup — phone keyboard capitalization', () => {
  it.each([
    ['Romanized', SEARCH_TYPES.ROMANIZED],
    ['Romanized first letters', SEARCH_TYPES.ROMANIZED_FIRST_LETTERS_ANYWHERE],
    ['Auto Detect', SEARCH_TYPES.AUTO_DETECT],
    ['Gurmukhi first letters', SEARCH_TYPES.FIRST_LETTERS],
  ])('does not capitalize the first letter for %s', (_label, type) => {
    renderSearchBar(type, '');
    expect(screen.getByRole('textbox')).toHaveAttribute('autocapitalize', 'none');
  });

  it('still shows a Gurmukhi query in Unicode', () => {
    renderSearchBar(SEARCH_TYPES.FIRST_LETTERS, 'hjn');
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('ਹਜਨ');
    expect(input).toHaveAttribute('autocapitalize', 'none');
  });
});
