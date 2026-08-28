import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import AutoScrollControl, { __resetAutoScrollEngineForTests } from '../AutoScrollControl';

jest.mock('@sikhi-ui/core', () => ({
  Box: ({ children, className }: any) => (
    <div data-testid="box" className={className}>
      {children}
    </div>
  ),
  Icon: ({ name }: any) => <span data-testid="icon" data-name={name} />,
  PrimaryButton: ({ children, onClick, 'aria-label': ariaLabel, className }: any) => (
    <button
      data-testid="primary-btn"
      aria-label={ariaLabel}
      className={className}
      onClick={onClick}
    >
      {children}
    </button>
  ),
  ProgressBar: ({ value, onChange, 'aria-label': ariaLabel }: any) => (
    <input
      data-testid="progress-bar"
      aria-label={ariaLabel}
      type="range"
      value={value}
      onChange={(e) => onChange?.(Number((e.target as HTMLInputElement).value))}
    />
  ),
}));

jest.mock('@/util/analytics', () => ({
  clickEvent: jest.fn(),
  trackEvent: jest.fn(),
  ACTIONS: {
    AUTOSCROLL_TOGGLED: 'autoscroll_toggled',
    AUTOSCROLL_SPEED_CHANGED: 'autoscroll_speed_changed',
    AUTOSCROLL_LOOP_TOGGLED: 'autoscroll_loop_toggled',
  },
}));

jest.mock('@/features/actions', () => ({
  setAutoScrolling: (value: boolean) => ({ type: 'SET_AUTO_SCROLLING', value }),
  toggleAutoScrollMode: () => ({ type: 'TOGGLE_AUTO_SCROLL_MODE' }),
}));

const { clickEvent } = jest.requireMock('@/util/analytics');

const mockStore = configureStore([]);

const renderControl = (overrides: { isAutoScrolling?: boolean } = {}) => {
  const store = mockStore({
    isAutoScrolling: overrides.isAutoScrolling ?? false,
    isLoadingAng: false,
  });
  return {
    store,
    ...render(
      <Provider store={store}>
        <AutoScrollControl />
      </Provider>,
    ),
  };
};

const findByLabel = (label: string) =>
  screen
    .getAllByTestId('primary-btn')
    .find((b) => b.getAttribute('aria-label') === label)!;

describe('AutoScrollControl', () => {
  beforeEach(() => {
    clickEvent.mockClear();
    __resetAutoScrollEngineForTests();
  });

  it('renders the speed label, toggle/loop/+/- buttons, and slider', () => {
    renderControl();
    expect(screen.getByText(/Speed \(30\)/)).toBeInTheDocument();
    expect(findByLabel('Toggle loop')).toBeInTheDocument();
    expect(findByLabel('Decrease speed')).toBeInTheDocument();
    expect(findByLabel('Increase speed')).toBeInTheDocument();
    expect(findByLabel('Start auto-scroll')).toBeInTheDocument();
    expect(screen.getByTestId('progress-bar')).toBeInTheDocument();
  });

  it('emits AUTOSCROLL_TOGGLED with on when the play button is clicked from a stopped state', () => {
    renderControl();
    fireEvent.click(findByLabel('Start auto-scroll'));
    expect(clickEvent).toHaveBeenCalledWith({
      action: 'autoscroll_toggled',
      label: 'on',
    });
  });

  it('emits AUTOSCROLL_TOGGLED with off when the pause button is clicked from a running state', () => {
    renderControl({ isAutoScrolling: true });
    fireEvent.click(findByLabel('Pause auto-scroll'));
    expect(clickEvent).toHaveBeenCalledWith({
      action: 'autoscroll_toggled',
      label: 'off',
    });
  });

  it('emits AUTOSCROLL_SPEED_CHANGED with the new speed when the + button is clicked', () => {
    renderControl();
    fireEvent.click(findByLabel('Increase speed'));
    expect(clickEvent).toHaveBeenCalledWith({
      action: 'autoscroll_speed_changed',
      label: '40',
    });
  });

  it('emits AUTOSCROLL_SPEED_CHANGED with the decreased speed when the - button is clicked', () => {
    renderControl();
    fireEvent.click(findByLabel('Decrease speed'));
    expect(clickEvent).toHaveBeenCalledWith({
      action: 'autoscroll_speed_changed',
      label: '20',
    });
  });

  it('emits AUTOSCROLL_LOOP_TOGGLED with on when loop is enabled', () => {
    renderControl();
    fireEvent.click(findByLabel('Toggle loop'));
    expect(clickEvent).toHaveBeenCalledWith({
      action: 'autoscroll_loop_toggled',
      label: 'on',
    });
  });

  it('emits AUTOSCROLL_LOOP_TOGGLED with off after toggling loop twice', () => {
    renderControl();
    fireEvent.click(findByLabel('Toggle loop'));
    fireEvent.click(findByLabel('Toggle loop'));
    expect(clickEvent).toHaveBeenLastCalledWith({
      action: 'autoscroll_loop_toggled',
      label: 'off',
    });
  });

  it('dispatches setAutoScrolling(true) when the play button is clicked from a stopped state', () => {
    const { store } = renderControl();
    fireEvent.click(findByLabel('Start auto-scroll'));
    expect(store.getActions()).toContainEqual({
      type: 'SET_AUTO_SCROLLING',
      value: true,
    });
  });
});
