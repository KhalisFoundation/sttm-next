import {
  sanitize,
  normalizeName,
  parseLegacyLabel,
  trackEvent,
  trackPageView,
  trackFlowStep,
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

  describe('trackFlowStep', () => {
    beforeEach(() => {
      window.gtag = jest.fn();
      try { sessionStorage.clear(); } catch { /* noop */ }
    });
    afterEach(() => {
      delete window.gtag;
    });

    it('attaches flow, flow_step and a flow_id', () => {
      trackFlowStep('search', 1, 'search_submitted', { search_type: 1 });
      const call = (window.gtag as jest.Mock).mock.calls[0];
      expect(call[1]).toBe('search_submitted');
      expect(call[2]).toEqual(
        expect.objectContaining({ flow: 'search', flow_step: 1, search_type: 1 }),
      );
      expect(typeof call[2].flow_id).toBe('string');
    });

    it('reuses the same flow_id across steps of one journey', () => {
      trackFlowStep('search', 1, 'search_submitted');
      trackFlowStep('search', 3, 'search_result_clicked');
      const calls = (window.gtag as jest.Mock).mock.calls;
      expect(calls[0][2].flow_id).toBe(calls[1][2].flow_id);
    });

    it('mints a new flow_id when a new journey starts (step 1)', () => {
      trackFlowStep('search', 1, 'search_submitted');
      const first = (window.gtag as jest.Mock).mock.calls[0][2].flow_id;
      trackFlowStep('search', 1, 'search_submitted');
      const second = (window.gtag as jest.Mock).mock.calls[1][2].flow_id;
      expect(second).not.toBe(first);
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
