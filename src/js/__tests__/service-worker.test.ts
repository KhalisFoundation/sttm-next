/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

// public/sw.js as the browser runs it, with a stand-in for the network and
// the Cache API.

const ORIGIN = 'https://next.sikhitothemax.org';
const SHABAD = 'https://api.banidb.com/v2/shabads/1';
const OFFLINE = 'You are offline (the offline page)';

type Handler = (event: FakeEvent) => void;
interface FakeEvent {
  request?: Request;
  data?: unknown;
  answer?: Promise<Response>;
  done: Promise<unknown>[];
  respondWith(answer: Promise<Response>): void;
  waitUntil(work: Promise<unknown>): void;
}

// Relative addresses are the site's own, as in the browser.
const keyOf = (r: Request | string) => (typeof r === 'string' ? new URL(r, ORIGIN).href : r.url);

// The Cache API, keyed by URL; each cache keeps its keys oldest first.
class FakeCaches {
  readonly stores = new Map<string, Map<string, Response>>();
  constructor(private readonly fetch: (r: Request | string) => Promise<Response>) {}
  async open(name: string) {
    if (!this.stores.has(name)) this.stores.set(name, new Map());
    const store = this.stores.get(name)!;
    return {
      put: async (r: Request | string, response: Response) => void store.set(keyOf(r), response),
      add: async (r: Request | string) => void store.set(keyOf(r), await this.fetch(r)),
      match: async (r: Request | string) => store.get(keyOf(r))?.clone(),
      delete: async (r: Request | string) => store.delete(keyOf(r)),
      keys: async () => [...store.keys()],
    };
  }
  async match(r: Request | string, { cacheName }: { cacheName?: string } = {}) {
    for (const [name, store] of this.stores)
      if ((!cacheName || cacheName === name) && store.has(keyOf(r))) return store.get(keyOf(r))!.clone();
    return undefined;
  }
  async keys() {
    return [...this.stores.keys()];
  }
  async delete(name: string) {
    return this.stores.delete(name);
  }
}

async function loadWorker() {
  const handlers: Record<string, Handler> = {};
  // What the network does: answers, fails (no internet), or never answers.
  let network: 'up' | 'down' | 'hanging' = 'up';
  const served: string[] = [];
  const fetch = (input: Request | string) => {
    const url = keyOf(input);
    served.push(url);
    if (network === 'down') return Promise.reject(new TypeError('Failed to fetch'));
    if (network === 'hanging') return new Promise<Response>(() => {});
    const { pathname, search } = new URL(url);
    if (pathname === '/offline.html')
      return Promise.resolve(new Response(OFFLINE, { headers: { 'Content-Type': 'text/html' } }));
    const type = url.startsWith(ORIGIN) && !pathname.includes('.') ? 'text/html' : 'application/json';
    return Promise.resolve(
      new Response(`online ${pathname}${search}`, { headers: { 'Content-Type': type } }),
    );
  };
  const caches = new FakeCaches(fetch);
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, handler: Handler) => (handlers[type] = handler),
    skipWaiting: () => Promise.resolve(),
    clients: { claim: () => Promise.resolve() },
  };
  vm.runInNewContext(readFileSync(join(__dirname, '../../../public/sw.js'), 'utf8'), {
    self,
    caches,
    fetch,
    Request,
    Response,
    URL,
    setTimeout: (...args: Parameters<typeof setTimeout>) => setTimeout(...args),
    Promise,
  });

  const event = (init: Partial<FakeEvent>): FakeEvent => ({
    done: [],
    respondWith(answer) {
      this.answer = answer;
    },
    waitUntil(work) {
      this.done.push(work);
    },
    ...init,
  });

  // The browser installs the worker while online.
  const install = event({});
  handlers.install(install);
  await Promise.all(install.done);

  // What the page gets for a request: the worker's answer, or null when the
  // worker leaves it to the network.
  const request = async (url: string, navigate = false) => {
    // Node can't make a navigation Request; the worker reads only these.
    const req = navigate
      ? ({ url, method: 'GET', mode: 'navigate', headers: new Headers() } as unknown as Request)
      : new Request(url);
    const e = event({ request: req });
    handlers.fetch(e);
    return e.answer ? (await e.answer).text() : null;
  };
  // A page opened by the browser (a navigation).
  const open = (url: string) => request(url, true);
  const message = async (data: unknown) => {
    const e = event({ data });
    handlers.message(e);
    await Promise.all(e.done);
  };

  return {
    open,
    request,
    message,
    served,
    setNetwork: (state: typeof network) => (network = state),
  };
}

describe('the service worker', () => {
  afterEach(() => jest.useRealTimers());

  it.each(['/control', '/sync'])('opens %s without internet once it was opened online', async (page) => {
    const sw = await loadWorker();
    expect(await sw.open(`${ORIGIN}${page}`)).toBe(`online ${page}`);

    sw.setNetwork('down');
    expect(await sw.open(`${ORIGIN}${page}#local=k7p2`)).toBe(`online ${page}`);
  });

  it('opens any page read before without internet, and the offline page for one never opened', async () => {
    const sw = await loadWorker();
    await sw.open(`${ORIGIN}/shabad?id=1`);
    await sw.open(`${ORIGIN}/ang?ang=1&source=G`);

    sw.setNetwork('down');
    expect(await sw.open(`${ORIGIN}/shabad?id=1`)).toBe('online /shabad?id=1');
    expect(await sw.open(`${ORIGIN}/ang?ang=1&source=G`)).toBe('online /ang?ang=1&source=G');
    expect(await sw.open(`${ORIGIN}/shabad?id=2`)).toBe(OFFLINE);
  });

  it('uses the saved page when the Wi-Fi has no internet and requests just hang', async () => {
    const sw = await loadWorker();
    await sw.open(`${ORIGIN}/control`);
    sw.setNetwork('hanging');
    jest.useFakeTimers();
    const page = sw.open(`${ORIGIN}/control`);
    await jest.advanceTimersByTimeAsync(4000);
    expect(await page).toBe('online /control');
  });

  it('gets the page from the network whenever there is internet', async () => {
    const sw = await loadWorker();
    await sw.open(`${ORIGIN}/control`);
    sw.served.length = 0;
    await sw.open(`${ORIGIN}/control`);
    expect(sw.served).toEqual([`${ORIGIN}/control`]);
  });

  it("never saves the site's API, pages for one reader, or other sites", async () => {
    const sw = await loadWorker();
    expect(await sw.open(`${ORIGIN}/api/khalis-ai/ask`)).toBeNull();
    expect(await sw.open(`${ORIGIN}/user/favourite-shabads`)).toBeNull();
    expect(await sw.open(`${ORIGIN}/mypothi/abc`)).toBeNull();
    expect(await sw.open('https://www.example.com/control')).toBeNull();
  });

  it('shows Gurbani read before when BaniDB cannot be reached', async () => {
    const sw = await loadWorker();
    const urls = [
      SHABAD,
      'https://api.banidb.com/v2/angs/1/G',
      'https://api.banidb.com/v2/banis/2',
      'https://api.banidb.com/v2/hukamnamas/today',
    ];
    for (const url of urls) await sw.request(url);
    sw.setNetwork('down');
    for (const url of urls) expect(await sw.request(url)).toBe(`online ${new URL(url).pathname}`);
  });

  it('never saves sync sessions, searches, random shabads or Next.js data requests', async () => {
    const sw = await loadWorker();
    expect(await sw.request('https://api.sikhitothemax.org/sync/join/ABC-XYZ')).toBeNull();
    expect(await sw.request('https://api.banidb.com/v2/search/hukam')).toBeNull();
    expect(await sw.request('https://api.banidb.com/v2/random')).toBeNull();
    expect(await sw.request(`${ORIGIN}/sync?_rsc=1x2y`)).toBeNull();
    expect(await sw.request(`${ORIGIN}/api/khalis-ai/ask`)).toBeNull();
  });

  it('keeps the latest 500 shabads, dropping the oldest', async () => {
    const sw = await loadWorker();
    for (let id = 1; id <= 501; id++) await sw.request(`https://api.banidb.com/v2/shabads/${id}`);
    sw.setNetwork('down');
    await expect(sw.request(SHABAD)).rejects.toThrow('Failed to fetch');
    expect(await sw.request('https://api.banidb.com/v2/shabads/2')).toBe('online /v2/shabads/2');
    expect(await sw.request('https://api.banidb.com/v2/shabads/501')).toBe('online /v2/shabads/501');
  });

  it("saves what the page's first visit loaded, so it all works offline", async () => {
    const sw = await loadWorker();
    const script = `${ORIGIN}/_next/static/chunks/app/control/page-abc123.js`;
    const font = `${ORIGIN}/assets/fonts/GurbaniAkharHeavy.woff2`;
    await sw.message({ type: 'save', page: `${ORIGIN}/control`, assets: [script, font] });

    sw.setNetwork('down');
    expect(await sw.open(`${ORIGIN}/control`)).toBe('online /control');
    expect(await sw.request(script)).toBe('online /_next/static/chunks/app/control/page-abc123.js');
    expect(await sw.request(font)).toBe('online /assets/fonts/GurbaniAkharHeavy.woff2');
  });

  it('saves a page the reader moved to inside the site, once', async () => {
    const sw = await loadWorker();
    await sw.message({ type: 'save', page: `${ORIGIN}/shabad?id=7` });
    await sw.message({ type: 'save', page: `${ORIGIN}/shabad?id=7` });
    expect(sw.served.filter((url) => url.includes('/shabad'))).toEqual([`${ORIGIN}/shabad?id=7`]);

    sw.setNetwork('down');
    expect(await sw.open(`${ORIGIN}/shabad?id=7`)).toBe('online /shabad?id=7');
  });

  it("doesn't save pages for one reader when asked to", async () => {
    const sw = await loadWorker();
    sw.served.length = 0;
    await sw.message({ type: 'save', page: `${ORIGIN}/user/favourite-shabads`, assets: [] });
    expect(sw.served).toEqual([]);
  });
});
