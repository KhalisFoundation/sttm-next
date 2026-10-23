import { safeDecodeURIComponent } from '../safe-decode';
import { getQueryParams } from '../get-query-params';
import { getParameterByName } from '../get-parameter-by-name';

describe('URL input that the browser cannot decode', () => {
  it('safeDecodeURIComponent falls back to the raw text', () => {
    expect(safeDecodeURIComponent('%E0%A8%97')).toBe('ਗ');
    expect(safeDecodeURIComponent('100%')).toBe('100%');
    expect(safeDecodeURIComponent('%E0%A8')).toBe('%E0%A8');
  });

  it('getQueryParams never throws', () => {
    expect(getQueryParams('?q=100%&type=0')).toEqual({ q: '100%', type: '0' });
    expect(getQueryParams('?q=%E0%A8&token=%00%ff')).toEqual({ q: '%E0%A8', token: '%00%ff' });
    expect(getQueryParams('?q=tu+thakur')).toEqual({ q: 'tu thakur' });
  });

  it('getParameterByName never throws', () => {
    expect(getParameterByName('q', 'https://x/?q=100%&a=1')).toBe('100%');
    expect(getParameterByName('q', 'https://x/?q=%E0%A8%97')).toBe('ਗ');
    expect(getParameterByName('missing', 'https://x/?q=1')).toBeUndefined();
  });
});
