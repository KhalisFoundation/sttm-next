import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { createStore } from 'redux';

import reducer from '@/features/reducers';
import { ShabadWidthSetting } from '../ShabadWidthSetting';

const mockIsMobile = jest.fn(() => false);

jest.mock('@khalisfoundation/sikhi-ui', () => ({
  PrimaryButton: ({
    children,
    onClick,
    'aria-pressed': pressed,
  }: {
    children: React.ReactNode;
    onClick: () => void;
    'aria-pressed': boolean;
  }) => (
    <button type="button" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  ),
  useIsMobile: () => mockIsMobile(),
}));

// saveToLocalStorage defers through rAF; run it synchronously.
beforeAll(() => {
  jest
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation((cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
});

beforeEach(() => {
  mockIsMobile.mockReturnValue(false);
});

const renderSetting = (shabadWidth = 'compact') => {
  const store = createStore(reducer, { shabadWidth });
  render(
    <Provider store={store}>
      <ShabadWidthSetting />
    </Provider>
  );
  return store;
};

describe('ShabadWidthSetting', () => {
  it('offers Compact, Wide and Full Width, with the current width pressed', () => {
    renderSetting('wide');
    expect(screen.getByRole('button', { name: 'Compact' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Wide' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Full Width' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('sets the shabad width when an option is chosen', () => {
    const store = renderSetting();
    fireEvent.click(screen.getByRole('button', { name: 'Full Width' }));
    expect(store.getState().shabadWidth).toBe('full');
    expect(screen.getByRole('button', { name: 'Full Width' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('is not shown on phones', () => {
    mockIsMobile.mockReturnValue(true);
    renderSetting();
    expect(screen.queryByRole('group', { name: 'Shabad width' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Wide' })).not.toBeInTheDocument();
  });
});
