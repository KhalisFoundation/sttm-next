import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';

import reducer from '@/features/reducers';
import { ReadingMode } from '../ReadingMode';

jest.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

// Stub Toggle as a labelled checkbox so each row is findable by its label.
jest.mock('@khalisfoundation/sikhi-ui', () => ({
  Toggle: ({ label, checked, onChange }: any) => (
    <input type="checkbox" aria-label={label} checked={checked} onChange={onChange} />
  ),
  Range: ({ 'aria-label': ariaLabel, value }: any) => (
    <input type="range" aria-label={ariaLabel} value={value} readOnly />
  ),
}));

jest.mock('@/components/AutoScrollControl', () => ({
  getAutoScrollSpeed: () => 20,
  setAutoScrollSpeed: jest.fn(),
}));

// saveToLocalStorage / analytics defer through rAF; run it synchronously and
// stub the analytics global so a click can't throw asynchronously.
beforeAll(() => {
  (global as unknown as { ga: jest.Mock }).ga = jest.fn();
  jest
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation((cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
});

const baseState = {
  splitView: false,
  readingMode: false,
  sehajPaathMode: false,
  immersiveReading: false,
  autoScrollMode: false,
};

const renderReadingMode = (overrides: Partial<typeof baseState> = {}) => {
  const store = createStore(reducer, { ...baseState, ...overrides });
  render(
    <Provider store={store}>
      <ReadingMode />
    </Provider>
  );
  return store;
};

describe('ReadingMode — Immersive Mode toggle', () => {
  it('renders the Immersive Mode toggle in the Reading Modes group', () => {
    renderReadingMode();
    // The section title now comes from the SettingsPanel wrapper; the component
    // just renders the toggles.
    const toggle = screen.getByLabelText('Immersive Mode') as HTMLInputElement;
    expect(toggle.checked).toBe(false);
  });

  it('dispatches the toggle and flips immersiveReading in the store on click', () => {
    const store = renderReadingMode();
    fireEvent.click(screen.getByLabelText('Immersive Mode'));
    expect(store.getState().immersiveReading).toBe(true);
  });

  it('reflects an already-enabled immersiveReading state as checked', () => {
    renderReadingMode({ immersiveReading: true });
    const toggle = screen.getByLabelText('Immersive Mode') as HTMLInputElement;
    expect(toggle.checked).toBe(true);
  });
});
