import { findShabads, toFindAnswer, toFoundShabads } from '../find-api';

describe('toFoundShabads', () => {
  it('keeps results with a usable id, as strings', () => {
    expect(
      toFoundShabads({
        results: [
          { shabadId: 906, verseId: 11825, foundBy: { tool: 'search_gurbani' } },
          { shabadId: 10267, verseId: null },
          { shabadId: 'x', verseId: 1 },
          { shabadId: -1, verseId: 1 },
          null,
        ],
      }),
    ).toEqual([
      { shabadId: '906', verseId: '11825' },
      { shabadId: '10267', verseId: null },
    ]);
  });

  it('treats a body without results as none', () => {
    expect(toFoundShabads(null)).toEqual([]);
    expect(toFoundShabads({})).toEqual([]);
  });
});

describe('toFindAnswer', () => {
  it('keeps the answer sentence, and treats a missing or empty one as none', () => {
    expect(toFindAnswer({ results: [], answer: ' This Shabad is in Raag Gauree. ' })).toBe(
      'This Shabad is in Raag Gauree.',
    );
    expect(toFindAnswer({ results: [] })).toBeNull();
    expect(toFindAnswer({ answer: '  ' })).toBeNull();
    expect(toFindAnswer({ answer: 3 })).toBeNull();
    expect(toFindAnswer(null)).toBeNull();
  });
});

describe('findShabads', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('posts the description to the find endpoint through the proxy', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: [{ shabadId: 906, verseId: 11825 }] }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(findShabads('tu thakur')).resolves.toEqual({
      shabads: [{ shabadId: '906', verseId: '11825' }],
      answer: null,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/khalis-ai/find',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ query: 'tu thakur' }) }),
    );
  });

  it('returns the answer sentence when the reader asked about the Shabad', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{ shabadId: 906, verseId: 11825 }],
        answer: 'This Shabad is in Raag Gauree. It is by Guru Arjan Dev Ji and on Ang 268 of Sri Guru Granth Sahib Ji.',
      }),
    }) as unknown as typeof fetch;

    await expect(findShabads('what raag is tu thakur in')).resolves.toEqual({
      shabads: [{ shabadId: '906', verseId: '11825' }],
      answer:
        'This Shabad is in Raag Gauree. It is by Guru Arjan Dev Ji and on Ang 268 of Sri Guru Granth Sahib Ji.',
    });
  });

  it("throws the backend's problem title on failure", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ title: 'The find service is unavailable' }),
    }) as unknown as typeof fetch;

    await expect(findShabads('tu thakur')).rejects.toThrow('The find service is unavailable (503)');
  });
});
