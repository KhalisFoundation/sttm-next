import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/util/khalis-ai-api', () => ({
  fetchQuota: () => Promise.resolve(null),
}));
jest.mock('@/util/analytics', () => ({ clickEvent: jest.fn(), ACTIONS: {} }));
jest.mock('@/util/khalis-ai-fresh-ask', () => ({ markFreshAsk: jest.fn() }));

import { FIND_EXAMPLES } from '@/util/khalis-ai-commands';
import { AskKhalisAI } from '../AskKhalisAI';

// The design system's own SearchBar and SimpleSelect, so the dropdown is found
// where a reader finds it: inside the box.
const box = () =>
  screen.getByRole('combobox', { name: 'Ask a question from Gurbani' });
const dropdown = () =>
  screen.getByRole('combobox', { name: 'Command' }) as HTMLSelectElement;
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const pick = (value: string) =>
  fireEvent.change(dropdown(), { target: { value } });
const send = () => fireEvent.keyDown(box(), { key: 'Enter' });

// jsdom has no matchMedia, which the SearchBar reads to tell phones apart.
beforeAll(() => {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    addListener: jest.fn(),
    removeListener: jest.fn(),
  }));
});

describe('AskKhalisAI command dropdown', () => {
  beforeEach(() => mockPush.mockClear());

  it('offers /ask, /find and /explain inside the box, with /ask picked', () => {
    const { container } = render(<AskKhalisAI onSubmit={jest.fn()} />);
    expect(dropdown()).toHaveValue('ask');
    expect([...dropdown().options].map((option) => option.textContent)).toEqual(
      ['/ask', '/find', '/explain']
    );
    expect(container.querySelector('.ask-khalis-ai')).toContainElement(
      dropdown()
    );
  });

  it('shows an example of the picked command as the placeholder', () => {
    render(<AskKhalisAI onSubmit={jest.fn()} />);
    expect(box()).toHaveAttribute(
      'placeholder',
      'How can I become a better Sikh?'
    );
    pick('find');
    expect(FIND_EXAMPLES).toContain(box().getAttribute('placeholder'));
    pick('explain');
    expect(box()).toHaveAttribute(
      'placeholder',
      'A Shabad ID, for example 23. Leave empty for the open Shabad'
    );
  });

  it('changes the find example each time find is picked again', () => {
    render(<AskKhalisAI onSubmit={jest.fn()} />);
    pick('find');
    const first = box().getAttribute('placeholder');
    pick('ask');
    pick('find');
    expect(box().getAttribute('placeholder')).not.toBe(first);
    expect(FIND_EXAMPLES).toContain(box().getAttribute('placeholder'));
  });

  it('sends an ask as the plain question', () => {
    const onSubmit = jest.fn();
    render(<AskKhalisAI onSubmit={onSubmit} />);
    type('what is naam');
    send();
    expect(onSubmit).toHaveBeenCalledWith('what is naam');
  });

  it('sends what is typed as the picked command, and keeps the command for the next one', () => {
    const onSubmit = jest.fn();
    render(<AskKhalisAI onSubmit={onSubmit} />);
    pick('find');
    type('tu thakur tum peh ardas');
    send();
    expect(onSubmit).toHaveBeenCalledWith('/find tu thakur tum peh ardas');
    expect(box()).toHaveValue('');
    expect(dropdown()).toHaveValue('find');
  });

  it('lets a command typed by hand win over the picked one', () => {
    const onSubmit = jest.fn();
    render(<AskKhalisAI onSubmit={onSubmit} />);
    pick('find');
    type('/explain 23');
    send();
    expect(onSubmit).toHaveBeenCalledWith('/explain 23');
  });

  it('sends explain with nothing typed in a chat, for the open shabad', () => {
    const onSubmit = jest.fn();
    render(<AskKhalisAI onSubmit={onSubmit} />);
    pick('explain');
    send();
    expect(onSubmit).toHaveBeenCalledWith('/explain');
  });

  it('sends nothing for an empty ask or find', () => {
    const onSubmit = jest.fn();
    render(<AskKhalisAI onSubmit={onSubmit} />);
    send();
    pick('find');
    send();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('picks a command chosen from the slash menu and clears the slash', () => {
    const onSubmit = jest.fn();
    render(<AskKhalisAI onSubmit={onSubmit} />);
    type('/f');
    send();
    expect(dropdown()).toHaveValue('find');
    expect(box()).toHaveValue('');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('is disabled while an answer is generating', () => {
    render(<AskKhalisAI onSubmit={jest.fn()} busy />);
    expect(dropdown()).toBeDisabled();
  });

  describe('outside a chat (home and search pages)', () => {
    it('opens the shabad page with the picked command in the question', () => {
      render(<AskKhalisAI />);
      pick('find');
      type('tu thakur');
      send();
      expect(mockPush).toHaveBeenCalledTimes(1);
      expect(mockPush.mock.calls[0][0]).toContain(
        `q=${encodeURIComponent('/find tu thakur')}`
      );
    });

    it('needs a Shabad ID for explain, as no shabad is open', () => {
      render(<AskKhalisAI />);
      pick('explain');
      expect(box()).toHaveAttribute(
        'placeholder',
        'A Shabad ID, for example 23'
      );
      send();
      expect(mockPush).not.toHaveBeenCalled();
    });
  });
});
