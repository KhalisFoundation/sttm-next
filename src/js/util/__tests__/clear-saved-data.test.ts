import { clearSavedData } from '../localstorage/clear-saved-data';

describe('clearSavedData', () => {
  it('forgets everything except the sign-in token', () => {
    window.localStorage.setItem('fontSize', '20');
    window.localStorage.setItem('persist:sttm', '{}');
    window.localStorage.setItem('khalis-ai:conversation', '[]');
    window.localStorage.setItem('__khalis_auth_token__', 'keep-me');
    window.sessionStorage.setItem('khalis-ai:fresh-ask', 'x');
    clearSavedData();
    expect(window.localStorage.length).toBe(1);
    expect(window.localStorage.getItem('__khalis_auth_token__')).toBe('keep-me');
    expect(window.sessionStorage.length).toBe(0);
  });
});
