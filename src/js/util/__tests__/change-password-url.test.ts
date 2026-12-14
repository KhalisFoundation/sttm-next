import { changePasswordUrl } from '../change-password-url';

describe('changePasswordUrl', () => {
  const SSO = 'https://sso.khalis.net/profile/';

  it('sends the reader back to the site they came from', () => {
    for (const origin of ['https://www.sikhitothemax.org', 'https://next.sikhitothemax.org', 'http://localhost:3000']) {
      const url = new URL(changePasswordUrl(SSO, origin));
      expect(`${url.origin}${url.pathname}`).toBe(SSO);
      expect(url.searchParams.get('redirect_url')).toBe(origin);
    }
  });

  it('replaces a redirect_url already in the setting', () => {
    const url = new URL(changePasswordUrl(`${SSO}?redirect_url=https://www.sikhitothemax.org`, 'https://dev.sikhitothemax.org'));
    expect(url.searchParams.getAll('redirect_url')).toEqual(['https://dev.sikhitothemax.org']);
  });

  it('leaves the page as set when the site is unknown (server rendering)', () => {
    expect(changePasswordUrl(SSO, undefined)).toBe(SSO);
  });

  it('is empty without a valid setting', () => {
    expect(changePasswordUrl(undefined, 'https://www.sikhitothemax.org')).toBe('');
    expect(changePasswordUrl('not a url', 'https://www.sikhitothemax.org')).toBe('');
  });
});
