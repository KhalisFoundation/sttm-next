import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { QueryClient, QueryClientProvider } from 'react-query';

import { NotificationsDropdown } from '../NotificationsDropdown';

const APPEAL_TITLE = 'SikhiToTheMax needs your help.';

const openBell = () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NotificationsDropdown />
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
};

const setToday = (date: Date) => {
  jest.spyOn(Date, 'now').mockReturnValue(date.getTime());
};

// A signed-out reader: no session token, so nothing is fetched.
describe('the year-end appeal in the header notifications', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows the appeal as a link to the donation page', async () => {
    setToday(new Date(2026, 11, 31, 23, 59));
    openBell();

    const link = await screen.findByRole('link', {
      name: new RegExp(APPEAL_TITLE),
    });
    expect(link).toHaveAttribute('href', 'https://dvn.org/onlinesangat');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveTextContent(
      'Please give before Dec 31, while your year-end seva is still doubled.'
    );
    expect(screen.queryByText('No notifications yet')).not.toBeInTheDocument();
  });

  it('is gone from 1 January', async () => {
    setToday(new Date(2027, 0, 1));
    openBell();

    expect(await screen.findByText('No notifications yet')).toBeInTheDocument();
    expect(screen.queryByText(APPEAL_TITLE)).not.toBeInTheDocument();
  });
});
