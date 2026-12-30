import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DonationAppeal } from '../DonationAppeal';

const LINES = [
  'ਵਾਹਿਗੁਰੂ ਜੀ ਕਾ ਖਾਲਸਾ, ਵਾਹਿਗੁਰੂ ਜੀ ਕੀ ਫ਼ਤਿਹ',
  'SikhiToTheMax needs your help.',
  'We want to keep building for you, but we can’t do it alone. If it has been part of your day, please give before Dec 31, while your year-end seva is still doubled.',
];

const setToday = (date: Date) => {
  jest.useFakeTimers();
  jest.setSystemTime(date);
};

describe('the year-end appeal on the home page', () => {
  let open: jest.SpyInstance;

  beforeEach(() => {
    open = jest.spyOn(window, 'open').mockImplementation(() => null);
  });

  afterEach(() => {
    open.mockRestore();
    jest.useRealTimers();
  });

  describe('through 31 December', () => {
    beforeEach(() => setToday(new Date(2026, 11, 24, 12)));

    it('shows the three lines in order', () => {
      const { container } = render(<DonationAppeal />);
      const shown = Array.from(container.querySelectorAll('p')).map((p) => p.textContent);
      expect(shown).toEqual(LINES);
    });

    it('opens the donation page in a new tab from the main button', () => {
      render(<DonationAppeal />);
      fireEvent.click(screen.getByRole('button', { name: 'Help' }));
      expect(open).toHaveBeenCalledWith(
        'https://dvn.org/onlinesangat',
        '_blank',
        'noopener,noreferrer'
      );
    });

    it('opens the note in a new tab from the second button', () => {
      render(<DonationAppeal />);
      fireEvent.click(screen.getByRole('button', { name: 'Read More' }));
      expect(open).toHaveBeenCalledWith(
        'https://khalisfoundation.substack.com/p/i-need-your-help-with-khalis',
        '_blank',
        'noopener,noreferrer'
      );
    });

    it.each([
      ['Help', 'donation_home_help_clicked'],
      ['Read More', 'donation_home_read_more_clicked'],
    ])('sends Google Analytics one event of its own for "%s"', (name, eventName) => {
      const gtag = jest.fn();
      Object.assign(window, { gtag });
      render(<DonationAppeal />);
      fireEvent.click(screen.getByRole('button', { name }));
      Object.assign(window, { gtag: undefined });

      expect(gtag.mock.calls).toEqual([
        ['event', eventName, { event_category: 'click', event_label: 'home' }],
      ]);
    });

    it('has no close button', () => {
      render(<DonationAppeal />);
      expect(screen.getAllByRole('button').map((b) => b.textContent?.trim())).toEqual([
        'Help',
        'Read More',
      ]);
    });

    it('is still there on the last evening', () => {
      setToday(new Date(2026, 11, 31, 23, 59));
      render(<DonationAppeal />);
      expect(screen.getByText(LINES[1])).toBeInTheDocument();
    });
  });

  it('is gone from 1 January', () => {
    setToday(new Date(2027, 0, 1, 0, 0));
    const { container } = render(<DonationAppeal />);
    expect(container).toBeEmptyDOMElement();
  });
});
