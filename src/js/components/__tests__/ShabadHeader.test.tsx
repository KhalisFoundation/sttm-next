import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from 'react-query';
import configureStore from 'redux-mock-store';
import { ThemeProvider } from '@khalisfoundation/sikhi-ui';

import { ShabadHeader } from '../ShabadHeader';

const renderOn = (date: Date) => {
  jest.spyOn(Date, 'now').mockReturnValue(date.getTime());
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Provider store={configureStore([])({ fullScreenMode: false })}>
        <ThemeProvider>
          <ShabadHeader />
        </ThemeProvider>
      </Provider>
    </QueryClientProvider>
  );
};

// jsdom has no matchMedia, which the theme provider reads on mount.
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

// The header that shabad pages use on a phone or tablet.
describe('the year-end appeal in the shabad header', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('adds a bell that opens the appeal, through 31 December', async () => {
    renderOn(new Date(2026, 11, 31, 23, 59));

    expect(screen.getByText('Alerts')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

    expect(await screen.findByText('SikhiToTheMax needs your help.')).toBeInTheDocument();
    const open = jest.spyOn(window, 'open').mockImplementation(() => null);
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    expect(open).toHaveBeenCalledWith(
      'https://dvn.org/onlinesangat',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('has only Search, Khalis AI and Menu from 1 January', () => {
    renderOn(new Date(2027, 0, 1));

    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(screen.getByText('Search')).toBeInTheDocument();
    expect(screen.getByText('Khalis AI')).toBeInTheDocument();
    expect(screen.getByText('Menu')).toBeInTheDocument();
    expect(screen.queryByText('Alerts')).not.toBeInTheDocument();
  });
});
