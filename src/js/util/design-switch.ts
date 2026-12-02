// "Go back to old version" opens the same page in the old design: the same
// path, query and hash on sikhitothemax.org. A few pages exist only in this
// design (the old site would show "Page not found"); those go to the nearest
// old page, or to its home page.

/** Old (pre-redesign) SikhiToTheMax web app. */
export const OLD_DESIGN_ORIGIN = 'https://sikhitothemax.org';

type PageLocation = Pick<Location, 'pathname' | 'search' | 'hash'>;

const shabadPath = (id: string | null) =>
  id && /^\d+$/.test(id) ? `/shabad?id=${id}` : '';

// The old page for one that exists only in this design, or null for a page
// the old site has under the same path.
const oldPageFor = (path: string, search: string): string | null => {
  // Home: without this design's query (e.g. ?mode=khalis-ai).
  if (path === '/') return '';
  // Pothi and the presenter: the old site has neither.
  if (/^\/(mypothi|public\/pothi|presenter)(\/|$)/.test(path)) return '';
  // Khalis AI pages: the Shabad they are about, when it's known.
  const explain = path.match(/^\/explain\/([^/]+)$/);
  if (explain) return shabadPath(explain[1]);
  if (/^\/deep-dive(\/|$)/.test(path)) return shabadPath(new URLSearchParams(search).get('shabad'));
  // The old site has no Bhai Gurdas Vaaran index, and one Rehat Maryada page
  // without a language.
  if (path === '/index/bhai-gurdas-vaaran') return '/index';
  if (path.startsWith('/rehat-maryadha/')) return '/rehat-maryadha';
  return null;
};

/**
 * The old design's path (with query and hash) for a page of this one, or ''
 * for its home page.
 */
export const toOldDesignPath = ({ pathname, search, hash }: PageLocation): string => {
  // `/bani-index/...` is this design's other spelling of `/index/...`.
  const path = (pathname.replace(/\/+$/, '') || '/').replace(/^\/bani-index(?=\/|$)/, '/index');
  return oldPageFor(path, search) ?? `${path}${search}${hash}`;
};

/** Full URL of the given page in the old design. */
export const toOldDesignUrl = (location: PageLocation): string =>
  `${OLD_DESIGN_ORIGIN}${toOldDesignPath(location)}`;
