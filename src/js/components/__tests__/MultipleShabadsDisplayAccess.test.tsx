import React from 'react';
import { Provider } from 'react-redux';
import { render, screen, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom';
import { mockStore } from '../__mocks__';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock('@khalisfoundation/sikhi-ui', () => ({
  PrimaryButton: ({ children, onClick, ...rest }: React.PropsWithChildren<{
    onClick?: () => void;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
    variant?: string;
    mode?: string;
    size?: string;
    shape?: string;
  }> & React.HTMLAttributes<HTMLButtonElement>) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { variant, mode, size, shape, leftIcon, rightIcon, ...domRest } = rest;
    return (
      <button onClick={onClick} {...domRest}>
        {leftIcon}
        {children}
        {rightIcon}
      </button>
    );
  },
  Icon: ({ name, size }: { name?: string; size?: string }) => <span data-icon={name} data-size={size} />,
  Divider: () => <hr />,
  Dialog: ({ children, isOpen, headerLeft, headerRight }: { children?: React.ReactNode; isOpen?: boolean; headerLeft?: React.ReactNode; headerRight?: React.ReactNode }) =>
    isOpen ? (
      <div>
        {headerLeft}
        {headerRight}
        {children}
      </div>
    ) : null,
}));

import MultipleShabadsDisplay from "../MultipleShabadsDisplay";

// The panel is always mounted; closed, it only slides off screen.
const renderPanel = (open: boolean) => {
  const store = mockStore({ multipleShabads: [], showMultiViewPanel: open });
  store.dispatch = jest.fn();
  global.scrollTo = jest.fn();
  render(
    <Provider store={store}>
      <MultipleShabadsDisplay />
    </Provider>,
  );
  return store;
};

describe('Multi View panel and assistive tech', () => {
  it('closed: is not a dialog, and nothing in it can be focused', () => {
    renderPanel(false);
    const panel = screen.getByTestId('multi-view');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(panel).not.toHaveAttribute('aria-modal');
    expect(panel).toHaveAttribute('inert');
  });

  it('open: is a modal dialog that can be used', () => {
    renderPanel(true);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).not.toHaveAttribute('inert');
  });

  it('closed: Escape does nothing', () => {
    const store = renderPanel(false);
    fireEvent.keyDown(document, { code: 'Escape' });
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  it('open: Escape closes it', () => {
    const store = renderPanel(true);
    fireEvent.keyDown(document, { code: 'Escape' });
    expect(store.dispatch).toHaveBeenCalled();
  });
});
