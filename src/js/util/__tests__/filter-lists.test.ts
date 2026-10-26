import { getWriterList } from '../writer/get-writer-list';
import { getRaagList } from '../raag/get-raag-list';

// jsdom has no Response; this is the part of one that Fetch reads.
const fakeResponse = (body: string, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.resolve().then(() => JSON.parse(body)),
  text: () => Promise.resolve(body),
});
const json = (body: unknown, status = 200) => fakeResponse(JSON.stringify(body), status);

describe('writer and raag filter lists', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('build the lists from rows', async () => {
    global.fetch = jest.fn().mockResolvedValue(json({ rows: [{ WriterID: 0, WriterEnglish: 'Unknown' }, { WriterID: 1, WriterEnglish: 'Guru Nanak Dev Ji' }] })) as unknown as typeof fetch;
    await expect(getWriterList()).resolves.toEqual([
      { writerID: 'all', writerEnglish: 'All Writers' },
      { writerID: 1, writerEnglish: 'Guru Nanak Dev Ji' },
    ]);
  });

  it('reject, rather than hang, on a body without rows or a failed status', async () => {
    global.fetch = jest.fn().mockResolvedValue(json({ error: 'nope' })) as unknown as typeof fetch;
    await expect(getWriterList()).rejects.toThrow(/unexpected response/);
    await expect(getRaagList()).rejects.toThrow(/unexpected response/);
    global.fetch = jest.fn().mockResolvedValue(fakeResponse('Too Many Requests', 429)) as unknown as typeof fetch;
    await expect(getRaagList()).rejects.toThrow(/429/);
  });
});
