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

type Handler = (event: FakeEvent) => void;
interface FakeEvent {
  request?: Request;
  data?: unknown;
  answer?: Promise<Response>;
  done: Promise<unknown>[];
  respondWith(answer: Promise<Response>): void;
  waitUntil(work: Promise<unknown>): void;
}

// The Cache API, keyed by URL.
class FakeCaches {
  readonly stores = new Map<string, Map<string, Response>>();
  async open(name: string) {
    if (!this.stores.has(name)) this.stores.set(name, new Map());
    const store = this.stores.get(name)!;
    const key = (r: Request | string) => (typeof r === 'string' ? r : r.url);
    return {
      put: async (r: Request | string, response: Response) => void store.set(key(r), response),
      match: async (r: Request | string) => store.get(key(r))?.clone(),
    };
  }
  async match(r: Request | string, { cacheName }: { cacheName?: string } = {}) {
    const url = typeof r === 'string' ? r : r.url;
    for (const [name, store] of this.stores)
      if ((!cacheName || cacheName === name) && store.has(url)) return store.get(url)!.clone();
    return undefined;
  }
  async keys() {
    return [...this.stores.keys()];
  }
  async delete(name: string) {
    return this.stores.delete(name);
  }
}

function loadWorker() {
  const handlers: Record<string, Handler> = {};
  const caches = new FakeCaches();
  // What the network does: answers, fails (no internet), or never answers.
  let network: 'up' | 'down' | 'hanging' = 'up';
  const served: string[] = [];
  const fetch = (input: Request | string) => {
    const url = typeof input === 'string' ? input : input.url;
    served.push(url);
    if (network === 'down') return Promise.reject(new TypeError('Failed to fetch'));
    if (network === 'hanging') return new Promise<Response>(() => {});
    return Promise.resolve(new Response(`online ${new URL(url).pathname}`, { status: 200 }));
  };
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

  // What the page gets for a request: the worker's answer, or the network's
  // when the worker leaves it alone (null).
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

describe('the service worker for the Controller and Sangat Sync pages', () => {
  afterEach(() => jest.useRealTimers());

  it.each(['/control', '/sync'])('opens %s without internet once it was opened online', async (page) => {
    const sw = loadWorker();
    expect(await sw.open(`${ORIGIN}${page}`)).toBe(`online ${page}`);

    sw.setNetwork('down');
    expect(await sw.open(`${ORIGIN}${page}#local=k7p2`)).toBe(`online ${page}`);
  });

  it('uses the saved page when the Wi-Fi has no internet and requests just hang', async () => {
    const sw = loadWorker();
    await sw.open(`${ORIGIN}/control`);
    sw.setNetwork('hanging');
    jest.useFakeTimers();
    const page = sw.open(`${ORIGIN}/control`);
    await jest.advanceTimersByTimeAsync(4000);
    expect(await page).toBe('online /control');
  });

  it('gets the page from the network whenever there is internet', async () => {
    const sw = loadWorker();
    await sw.open(`${ORIGIN}/control`);
    sw.served.length = 0;
    await sw.open(`${ORIGIN}/control`);
    expect(sw.served).toEqual([`${ORIGIN}/control`]);
  });

  it('leaves every other page alone', async () => {
    const sw = loadWorker();
    expect(await sw.open(`${ORIGIN}/shabad?id=1`)).toBeNull();
    expect(await sw.open(`${ORIGIN}/`)).toBeNull();
    expect(await sw.open('https://www.example.com/control')).toBeNull();
  });

  it('shows Gurbani the page fetched before, when BaniDB cannot be reached', async () => {
    const sw = loadWorker();
    expect(await sw.request(SHABAD)).toBe('online /v2/shabads/1');
    sw.setNetwork('down');
    expect(await sw.request(SHABAD)).toBe('online /v2/shabads/1');
  });

  it('never saves sync sessions, searches or Next.js data requests', async () => {
    const sw = loadWorker();
    expect(await sw.request('https://api.sikhitothemax.org/sync/join/ABC-XYZ')).toBeNull();
    expect(await sw.request('https://api.banidb.com/v2/search/hukam')).toBeNull();
    expect(await sw.request(`${ORIGIN}/sync?_rsc=1x2y`)).toBeNull();
    expect(await sw.request(`${ORIGIN}/api/khalis-ai/ask`)).toBeNull();
  });

  it("saves what the page's first visit loaded, so it all works offline", async () => {
    const sw = loadWorker();
    const script = `${ORIGIN}/_next/static/chunks/app/control/page-abc123.js`;
    const font = `${ORIGIN}/assets/fonts/GurbaniAkharHeavy.woff2`;
    await sw.message({ type: 'save', page: `${ORIGIN}/control`, assets: [script, font] });

    sw.setNetwork('down');
    expect(await sw.open(`${ORIGIN}/control`)).toBe('online /control');
    expect(await sw.request(script)).toBe('online /_next/static/chunks/app/control/page-abc123.js');
    expect(await sw.request(font)).toBe('online /assets/fonts/GurbaniAkharHeavy.woff2');
  });

  it("doesn't save other pages it is asked to", async () => {
    const sw = loadWorker();
    await sw.message({ type: 'save', page: `${ORIGIN}/shabad?id=1`, assets: [] });
    expect(sw.served).toEqual([]);
  });
});
