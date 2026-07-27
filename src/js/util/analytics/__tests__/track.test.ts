import {
  sanitize,
  normalizeName,
  parseLegacyLabel,
  trackEvent,
  trackPageView,
} from '../track';
import { clickEvent, errorEvent } from '../events';
import { pageView } from '../page-view';

describe('analytics/track', () => {
  describe('sanitize', () => {
    it('drops undefined / null / empty-string values', () => {
      expect(sanitize({ a: 1, b: undefined, c: '', d: 'x' })).toEqual({ a: 1, d: 'x' });
    });

    it('clamps strings to 100 chars', () => {
      const long = 'x'.repeat(250);
      expect((sanitize({ q: long }).q as string).length).toBe(100);
    });

    it('coerces non-finite numbers to 0 and keeps booleans', () => {
      expect(sanitize({ n: NaN, b: false })).toEqual({ n: 0, b: false });
    });
  });

  describe('normalizeName', () => {
    it('kebab-cases and spaces become snake_case', () => {
      expect(normalizeName('search-query')).toBe('search_query');
      expect(normalizeName('Ang Not Found')).toBe('ang_not_found');
    });

    it('strips invalid chars and leading non-letters, caps at 40', () => {
      expect(normalizeName('123-go!')).toBe('go');
      expect(normalizeName('a'.repeat(60)).length).toBe(40);
      expect(normalizeName(undefined)).toBe('event');
    });
  });

  describe('parseLegacyLabel', () => {
    it('explodes a packed key:value label into params', () => {
      expect(parseLegacyLabel('page:/x,item_id:5,is_logged_in:true')).toEqual({
        page: '/x',
        item_id: '5',
        is_logged_in: 'true',
      });
    });

    it('keeps a plain value under `label`', () => {
      expect(parseLegacyLabel('print')).toEqual({ label: 'print' });
      expect(parseLegacyLabel(3)).toEqual({ label: 3 });
    });

    it('does not mis-parse error messages with stray colons', () => {
      expect(parseLegacyLabel('failed: timeout, retrying')).toEqual({
        label: 'failed: timeout, retrying',
      });
    });

    it('returns {} for empty', () => {
      expect(parseLegacyLabel(undefined)).toEqual({});
      expect(parseLegacyLabel('')).toEqual({});
    });
  });

  describe('trackEvent / gtag dispatch', () => {
    beforeEach(() => {
      window.gtag = jest.fn();
    });
    afterEach(() => {
      delete window.gtag;
    });

    it('sends a sanitized GA4 event', () => {
      trackEvent('search_submitted', { search_type: 1, empty: undefined });
      expect(window.gtag).toHaveBeenCalledWith(
        'event',
        'search_submitted',
        expect.objectContaining({ search_type: 1 }),
      );
      expect(window.gtag).not.toHaveBeenCalledWith(
        'event',
        'search_submitted',
        expect.objectContaining({ empty: expect.anything() }),
      );
    });

    it('no-ops when gtag is absent', () => {
      delete window.gtag;
      expect(() => trackEvent('x')).not.toThrow();
    });

    it('trackPageView sends a page_view with page_path', () => {
      trackPageView('/shabad?id=1');
      expect(window.gtag).toHaveBeenCalledWith(
        'event',
        'page_view',
        expect.objectContaining({ page_path: '/shabad?id=1' }),
      );
    });
  });

  describe('legacy shims route to GA4', () => {
    beforeEach(() => {
      window.gtag = jest.fn();
    });
    afterEach(() => {
      delete window.gtag;
    });

    it('clickEvent maps action->name and explodes the label', () => {
      clickEvent({ action: 'sidebar_item_clicked', label: 'page:/x,item_id:home' });
      expect(window.gtag).toHaveBeenCalledWith(
        'event',
        'sidebar_item_clicked',
        expect.objectContaining({ page: '/x', item_id: 'home' }),
      );
    });

    it('errorEvent tags event_category=error', () => {
      errorEvent({ action: 'ask-request-failed', label: 'no_results' });
      expect(window.gtag).toHaveBeenCalledWith(
        'event',
        'ask_request_failed',
        expect.objectContaining({ label: 'no_results', event_category: 'error' }),
      );
    });

    it('pageView shim sends a page_view', () => {
      pageView('/');
      expect(window.gtag).toHaveBeenCalledWith(
        'event',
        'page_view',
        expect.objectContaining({ page_path: '/' }),
      );
    });
  });
});
