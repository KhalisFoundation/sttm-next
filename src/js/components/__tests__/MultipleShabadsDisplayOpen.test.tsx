import React from 'react';
import { Provider } from 'react-redux';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { mockStore } from '../__mocks__';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
}));

// The same stand-in as the panel's other tests: this checks the address
// Display opens, not how the library renders.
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

import MultipleShabadsDisplay from '../MultipleShabadsDisplay';

const openPanel = (multipleShabads: unknown[]) => {
  const store = mockStore({ multipleShabads, showMultiViewPanel: true });
  store.dispatch = jest.fn();
  global.scrollTo = jest.fn();
  render(
    <Provider store={store}>
      <MultipleShabadsDisplay />
    </Provider>,
  );
};

const display = () => fireEvent.click(screen.getByRole('button', { name: 'Display' }));

describe('Multi View Display', () => {
  beforeEach(() => mockPush.mockClear());

  it('opens the shabads alone on the shabad page, as before', () => {
    openPanel([
      { verseId: 4, id: 4, shabadId: 1, verse: 'One' },
      { verseId: 90, id: 90, shabadId: 12, verse: 'Two' },
    ]);
    display();
    expect(mockPush).toHaveBeenCalledWith('/shabad?id=1,12&highlight=4,90');
  });

  it('opens the banis too, in the order of the list', () => {
    openPanel([
      { verseId: 4, id: 4, shabadId: 1, verse: 'One' },
      { type: 'bani', id: 2, baaniId: 2, title: 'ਜਪੁਜੀ ਸਾਹਿਬ' },
      { verseId: 90, id: 90, shabadId: 12, verse: 'Two' },
    ]);
    display();
    expect(mockPush).toHaveBeenCalledWith('/multi-view?items=shabad:1:4,bani:2,shabad:12:90');
  });

  it('opens a list of banis alone', () => {
    openPanel([{ type: 'bani', id: 2, baaniId: 2, title: 'ਜਪੁਜੀ ਸਾਹਿਬ' }]);
    display();
    expect(mockPush).toHaveBeenCalledWith('/multi-view?items=bani:2');
  });
});
