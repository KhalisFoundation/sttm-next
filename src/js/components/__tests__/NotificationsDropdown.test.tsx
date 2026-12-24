import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { QueryClient, QueryClientProvider } from 'react-query';

import { NotificationsDropdown } from '../NotificationsDropdown';
import { LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN } from '@/constants';
import { fetchNotifications } from '@/util/notifications-api';

jest.mock('@/util/notifications-api', () => ({
  fetchNotifications: jest.fn(),
  markNotificationsRead: jest.fn(),
}));

const APPEAL_TITLE = 'SikhiToTheMax needs your help.';

const renderBell = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NotificationsDropdown />
    </QueryClientProvider>
  );

const openBell = () => {
  renderBell();
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
};

// A signed-in reader whose feed reports this many unread notifications.
const signInWithUnread = (unreadCount: number) => {
  window.localStorage.setItem(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN, 'token');
  (fetchNotifications as jest.Mock).mockResolvedValue({
    notifications: [],
    unreadCount,
  });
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

describe('the count on the notifications bell', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('is 1 for a signed-out reader while the appeal is on', () => {
    setToday(new Date(2026, 11, 31, 23, 59));
    renderBell();

    expect(screen.getByTestId('notification-count')).toHaveTextContent(/^1$/);
  });

  it('adds the appeal to the unread notifications', async () => {
    setToday(new Date(2026, 11, 31, 23, 59));
    signInWithUnread(2);
    renderBell();

    await waitFor(() =>
      expect(screen.getByTestId('notification-count')).toHaveTextContent(/^3$/)
    );
  });

  it('is only the unread notifications from 1 January', async () => {
    setToday(new Date(2027, 0, 1));
    signInWithUnread(2);
    renderBell();

    expect(await screen.findByTestId('notification-count')).toHaveTextContent(
      /^2$/
    );
  });

  it('stops at 9+', async () => {
    setToday(new Date(2027, 0, 1));
    signInWithUnread(12);
    renderBell();

    expect(await screen.findByTestId('notification-count')).toHaveTextContent(
      /^9\+$/
    );
  });

  it('is not shown when there is nothing unread', () => {
    setToday(new Date(2027, 0, 1));
    renderBell();

    expect(screen.queryByTestId('notification-count')).not.toBeInTheDocument();
  });
});
