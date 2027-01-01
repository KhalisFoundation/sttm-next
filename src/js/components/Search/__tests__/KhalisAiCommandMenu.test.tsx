import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/util/khalis-ai-api', () => ({ fetchQuota: () => Promise.resolve(null) }));
jest.mock('@/util/analytics', () => ({ clickEvent: jest.fn(), ACTIONS: {} }));
jest.mock('@/util/khalis-ai-fresh-ask', () => ({ markFreshAsk: jest.fn() }));

// The design system's chat SearchBar, as far as the composer relies on it: its
// own Enter-to-send on the textarea, with textareaProps spread after it.
jest.mock('@khalisfoundation/sikhi-ui', () => ({
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  SearchBar: ({ values, onChange, onSearch, textareaProps }: any) => (
    <textarea
      data-testid="ask-input"
      value={values.query}
      onChange={(e) => onChange({ ...values, query: e.target.value })}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          onSearch(values);
        }
      }}
      {...textareaProps}
    />
  ),
}));

import { AskKhalisAI } from '../AskKhalisAI';
import { matchingCommands } from '../KhalisAiCommandMenu';

const type = (value: string) =>
  fireEvent.change(screen.getByTestId('ask-input'), { target: { value } });
const press = (key: string) => fireEvent.keyDown(screen.getByTestId('ask-input'), { key });
const optionNames = () =>
  screen
    .queryAllByRole('option')
    .map((option) => option.querySelector('.khalis-ai-command-menu__name')?.textContent);

describe('matchingCommands', () => {
  it.each([
    ['/', ['ask', 'find', 'explain']],
    ['/a', ['ask']],
    ['/f', ['find']],
    ['/EX', ['explain']],
    ['/find', ['find']],
    ['/x', []],
    ['/find tu', []],
    ['', []],
    ['find', []],
    [' /', []],
  ])('%j → %j', (query, names) => {
    expect(matchingCommands(query).map((command) => command.name)).toEqual(names);
  });
});

describe('AskKhalisAI slash commands', () => {
  it('offers the commands when a slash is typed', () => {
    render(<AskKhalisAI onSubmit={jest.fn()} />);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    type('/');
    expect(optionNames()).toEqual(['/ask', '/find', '/explain']);
    expect(screen.getByTestId('ask-input')).toHaveAttribute('aria-expanded', 'true');
  });

  it('narrows the commands as the name is typed', () => {
    render(<AskKhalisAI onSubmit={jest.fn()} />);
    type('/e');
    expect(optionNames()).toEqual(['/explain']);
  });

  it('picks the highlighted command on Enter, without sending', () => {
    const onSubmit = jest.fn();
    render(<AskKhalisAI onSubmit={onSubmit} />);
    type('/');
    press('ArrowDown');
    press('Enter');
    // The slash is cleared and the command is picked: what is typed next is
    // sent as that command.
    expect(screen.getByTestId('ask-input')).toHaveValue('');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    type('tu thakur');
    press('Enter');
    expect(onSubmit).toHaveBeenCalledWith('/find tu thakur');
  });

  it('wraps around with the arrow keys', () => {
    render(<AskKhalisAI onSubmit={jest.fn()} />);
    type('/');
    press('ArrowUp');
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('/explain');
  });

  it('picks a command that is clicked', () => {
    const onSubmit = jest.fn();
    render(<AskKhalisAI onSubmit={onSubmit} />);
    type('/');
    fireEvent.click(screen.getByRole('option', { name: /\/explain/ }));
    expect(screen.getByTestId('ask-input')).toHaveValue('');
    type('23');
    press('Enter');
    expect(onSubmit).toHaveBeenCalledWith('/explain 23');
  });

  it('closes on Escape until the text changes', () => {
    render(<AskKhalisAI onSubmit={jest.fn()} />);
    type('/');
    press('Escape');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    type('/f');
    expect(optionNames()).toEqual(['/find']);
  });

  it('still sends on Enter once the menu is closed', () => {
    const onSubmit = jest.fn();
    render(<AskKhalisAI onSubmit={onSubmit} />);
    type('/find tu thakur');
    press('Enter');
    expect(onSubmit).toHaveBeenCalledWith('/find tu thakur');
  });

  it('offers nothing while a turn is generating', () => {
    render(<AskKhalisAI onSubmit={jest.fn()} busy />);
    type('/');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
