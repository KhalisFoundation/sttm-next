import { toOldDesignPath, toOldDesignUrl, OLD_DESIGN_ORIGIN } from '../design-switch';

const at = (url: string) => {
  const { pathname, search, hash } = new URL(url, 'https://next.sikhitothemax.org');
  return { pathname, search, hash };
};

describe('toOldDesignPath', () => {
  it.each([
    ['/shabad?id=1&highlight=3', '/shabad?id=1&highlight=3'],
    ['/shabad?random', '/shabad?random'],
    ['/search?q=hhnh&type=0&source=all', '/search?q=hhnh&type=0&source=all'],
    ['/ang?ang=1&source=G', '/ang?ang=1&source=G'],
    ['/hukamnama', '/hukamnama'],
    ['/sundar-gutka', '/sundar-gutka'],
    ['/sundar-gutka/japujee-saahib', '/sundar-gutka/japujee-saahib'],
    ['/amrit-keertan/shabads/123', '/amrit-keertan/shabads/123'],
    ['/sync/ABC-DEF', '/sync/ABC-DEF'],
    ['/control', '/control'],
    ['/help#keyboard', '/help#keyboard'],
    ['/about', '/about'],
    ['/terms-of-service', '/terms-of-service'],
    ['/review-shabad/42', '/review-shabad/42'],
    ['/user/favourite-shabads', '/user/favourite-shabads'],
  ])('keeps %s as is', (from, to) => {
    expect(toOldDesignPath(at(from))).toBe(to);
  });

  it('keeps the index pages the old site has, under either spelling', () => {
    expect(toOldDesignPath(at('/index'))).toBe('/index');
    expect(toOldDesignPath(at('/index/sri-guru-granth-sahib'))).toBe('/index/sri-guru-granth-sahib');
    expect(toOldDesignPath(at('/bani-index/amrit-keertan'))).toBe('/index/amrit-keertan');
    expect(toOldDesignPath(at('/bani-index'))).toBe('/index');
  });

  it('sends index pages the old site lacks to its index', () => {
    expect(toOldDesignPath(at('/index/bhai-gurdas-vaaran'))).toBe('/index');
  });

  it('drops the Rehat Maryada language, which the old site has no page for', () => {
    expect(toOldDesignPath(at('/rehat-maryadha/en'))).toBe('/rehat-maryadha');
  });

  it('opens the Shabad a Khalis AI page is about', () => {
    expect(toOldDesignPath(at('/explain/2101'))).toBe('/shabad?id=2101');
    expect(toOldDesignPath(at('/deep-dive/5,6?shabad=2101'))).toBe('/shabad?id=2101');
    expect(toOldDesignPath(at('/deep-dive/5,6'))).toBe('');
  });

  it('falls back to the home page for home and pages the old site lacks', () => {
    expect(toOldDesignPath(at('/'))).toBe('');
    expect(toOldDesignPath(at('/?mode=khalis-ai'))).toBe('');
    expect(toOldDesignPath(at('/mypothi/abc'))).toBe('');
    expect(toOldDesignPath(at('/public/pothi/1/2'))).toBe('');
    expect(toOldDesignPath(at('/presenter'))).toBe('');
  });

  it('keeps any other path as is (the old site has it, or shows its own not-found page)', () => {
    expect(toOldDesignPath(at('/shabadx?id=1'))).toBe('/shabadx?id=1');
    expect(toOldDesignPath(at('/rehat-maryadha'))).toBe('/rehat-maryadha');
  });

  it('ignores a trailing slash', () => {
    expect(toOldDesignPath(at('/hukamnama/'))).toBe('/hukamnama');
  });
});

describe('toOldDesignUrl', () => {
  it('is the old origin plus the mapped path', () => {
    expect(toOldDesignUrl(at('/shabad?id=1'))).toBe(`${OLD_DESIGN_ORIGIN}/shabad?id=1`);
    expect(toOldDesignUrl(at('/'))).toBe(OLD_DESIGN_ORIGIN);
  });
});
