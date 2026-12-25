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

  it('shows the appeal with its two buttons', async () => {
    setToday(new Date(2026, 11, 31, 23, 59));
    openBell();

    expect(await screen.findByText(APPEAL_TITLE)).toBeInTheDocument();
    expect(
      screen.getByText(
        'Please give before Dec 31, while your year-end seva is still doubled.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Help' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Read More' })
    ).toBeInTheDocument();
    expect(screen.queryByText('No notifications yet')).not.toBeInTheDocument();
  });

  it('opens the donation page in a new tab from "Help"', async () => {
    setToday(new Date(2026, 11, 31, 23, 59));
    const open = jest.spyOn(window, 'open').mockImplementation(() => null);
    openBell();

    fireEvent.click(await screen.findByRole('button', { name: 'Help' }));
    expect(open).toHaveBeenCalledWith(
      'https://dvn.org/onlinesangat',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('opens the note in a new tab from "Read More"', async () => {
    setToday(new Date(2026, 11, 31, 23, 59));
    const open = jest.spyOn(window, 'open').mockImplementation(() => null);
    openBell();

    fireEvent.click(await screen.findByRole('button', { name: 'Read More' }));
    expect(open).toHaveBeenCalledWith(
      'https://khalisfoundation.substack.com/p/i-need-your-help-with-khalis',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it.each([
    ['Help', 'donation_notifications_help_clicked'],
    ['Read More', 'donation_notifications_read_more_clicked'],
  ])('sends Google Analytics one event of its own for "%s"', async (name, eventName) => {
    setToday(new Date(2026, 11, 31, 23, 59));
    jest.spyOn(window, 'open').mockImplementation(() => null);
    openBell();
    const button = await screen.findByRole('button', { name });

    const gtag = jest.fn();
    Object.assign(window, { gtag });
    fireEvent.click(button);
    Object.assign(window, { gtag: undefined });

    expect(gtag.mock.calls).toEqual([
      [
        'event',
        eventName,
        { event_category: 'click', event_label: 'notifications' },
      ],
    ]);
  });

  it('is gone from 1 January', async () => {
    setToday(new Date(2027, 0, 1));
    openBell();

    expect(await screen.findByText('No notifications yet')).toBeInTheDocument();
    expect(screen.queryByText(APPEAL_TITLE)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Help' })
    ).not.toBeInTheDocument();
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
