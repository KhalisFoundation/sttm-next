import { fetchShabadAnnotations, toShabadAnnotations } from '../annotate-api';
import { annotationIndex, normalizeEnglish, placeOccurrences } from '../term-annotations';

// A response as the backend sends it for verse 10437 of Shabad 739.
const RESPONSE = {
  shabadId: '739',
  verses: [
    {
      verseId: 10437,
      english: {
        pss: "As I keep washing the Guru's feet, I receive the Naam-water.",
        pss_simple: "As I keep washing the Guru's feet, I drink the Naam-water.",
      },
      occurrences: {
        pss: [
          { start: 18, end: 33, text: "the Guru's feet", termId: 'phrase:1' },
          { start: 49, end: 53, text: 'Naam', termId: 'naam' },
        ],
        pss_simple: [{ start: 18, end: 33, text: "the Guru's feet", termId: 'phrase:1' }],
      },
    },
  ],
  terms: {
    'phrase:1': { label: "the Guru's feet", kind: 'metaphor', explanation: 'Humble surrender to the Guru.' },
    naam: { label: 'Naam', kind: 'preserved_term', explanation: "The Divine's presence, kept in remembrance." },
  },
};

describe('toShabadAnnotations', () => {
  it('keeps the verses, occurrences and terms the backend sent', () => {
    const annotations = toShabadAnnotations(RESPONSE);
    expect(annotations.verses[0].occurrences.pss.map((o) => o.text)).toEqual(["the Guru's feet", 'Naam']);
    expect(annotations.terms['phrase:1'].explanation).toBe('Humble surrender to the Guru.');
  });

  it('drops an occurrence whose term the response does not explain', () => {
    const annotations = toShabadAnnotations({
      ...RESPONSE,
      terms: { 'phrase:1': RESPONSE.terms['phrase:1'] },
    });
    expect(annotations.verses[0].occurrences.pss.map((o) => o.termId)).toEqual(['phrase:1']);
  });

  it('keeps the Gurmukhi and the sources it can read, dropping a malformed source', () => {
    const annotations = toShabadAnnotations({
      ...RESPONSE,
      terms: {
        ...RESPONSE.terms,
        'phrase:1': {
          ...RESPONSE.terms['phrase:1'],
          gurmukhi: 'ਗੁਰ ਕੇ ਚਰਣ',
          sources: [
            { kind: 'pss_padarth', text: 'ਚਰਣ = ਪੈਰ' },
            { kind: 'unknown', text: 'x' },
            { kind: 'pss_meaning' },
          ],
        },
      },
    });
    expect(annotations.terms['phrase:1'].gurmukhi).toBe('ਗੁਰ ਕੇ ਚਰਣ');
    expect(annotations.terms['phrase:1'].sources).toEqual([{ kind: 'pss_padarth', text: 'ਚਰਣ = ਪੈਰ' }]);
  });

  it('keeps an anthropomorphism and its basis, and ignores an unknown basis', () => {
    const annotations = toShabadAnnotations({
      shabadId: '739',
      verses: [],
      terms: {
        'phrase:1': { label: 'Your feet', kind: 'anthropomorphism', explanation: 'Refuge.', sources: [], basis: 'inferred' },
        'phrase:2': { label: 'ghari', kind: 'word', explanation: 'A moment.', sources: [], basis: 'guessed' },
      },
    });
    expect(annotations.terms['phrase:1']).toMatchObject({ kind: 'anthropomorphism', basis: 'inferred' });
    expect(annotations.terms['phrase:2']).not.toHaveProperty('basis');
  });

  it("keeps a phrase's other meanings and the verse each quote is from, dropping what it cannot read", () => {
    const quote = { kind: 'pss_meaning', text: 'ਤੇਰੇ ਚਰਨ', verseId: 15907 };
    const { terms } = toShabadAnnotations({
      ...RESPONSE,
      terms: {
        naam: { ...RESPONSE.terms.naam, more: 'nonsense' },
        'phrase:1': {
          ...RESPONSE.terms['phrase:1'],
          sources: [quote, { ...quote, verseId: 'x' }],
          more: [
            { explanation: 'The Naam.', sources: [quote, { kind: 'unknown', text: 'x' }] },
            { sources: [quote] },
          ],
        },
      },
    });
    expect(terms['phrase:1'].sources).toEqual([quote, { kind: 'pss_meaning', text: 'ਤੇਰੇ ਚਰਨ' }]);
    expect(terms['phrase:1'].more).toEqual([{ explanation: 'The Naam.', sources: [quote] }]);
    expect(terms.naam).not.toHaveProperty('more');
  });

  it('keeps who wrote a quote and the verse it is about, ignoring a garbled one', () => {
    const quote = { kind: 'other_teeka', text: 'ਸਰੂਪ', author: 'Faridkot Teeka', verseId: 15907, verse: 'ਜਿਤੁ ਦਿਸੈ ਦਰਬਾਰੁ ॥' };
    const { terms } = toShabadAnnotations({
      ...RESPONSE,
      terms: { naam: { ...RESPONSE.terms.naam, sources: [quote, { ...quote, author: 7, verse: '' }] } },
    });
    expect(terms.naam.sources).toEqual([quote, { kind: 'other_teeka', text: 'ਸਰੂਪ', verseId: 15907 }]);
  });

  it('keeps the highlights that fall inside the quote, in order and without overlaps', () => {
    const source = { kind: 'pss_meaning', text: 'ਸਰਨ ਪਉ ਮਨ' };
    const parse = (highlights: unknown) =>
      toShabadAnnotations({
        ...RESPONSE,
        terms: { naam: { ...RESPONSE.terms.naam, sources: [{ ...source, highlights }] } },
      }).terms.naam.sources[0];
    const outside = [{ start: 4, end: 99 }, { start: -1, end: 2 }, { start: 3, end: 3 }, { start: 'x', end: 2 }];
    expect(parse([{ start: 7, end: 9 }, { start: 0, end: 3 }, { start: 2, end: 6 }, ...outside]).highlights).toEqual([
      { start: 0, end: 3 },
      { start: 7, end: 9 },
    ]);
    expect(parse(outside)).toEqual(source);
    expect(parse('nonsense')).toEqual(source);
  });

  it('turns a garbled body into no annotations rather than throwing', () => {
    expect(toShabadAnnotations('nonsense')).toEqual({ shabadId: '', verses: [], terms: {} });
  });
});

// Stands in for the browser's fetch, answering every request with `response`.
function mockFetch(response: unknown): jest.Mock {
  const fetchMock = jest.fn().mockResolvedValue(response);
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

describe('fetchShabadAnnotations', () => {
  it('asks the proxied annotate endpoint for plain JSON and reads its answer', async () => {
    const fetchMock = mockFetch({ ok: true, json: async () => RESPONSE });
    const annotations = await fetchShabadAnnotations(739);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/khalis-ai/annotate');
    expect(init.headers.accept).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ shabadId: '739' });
    expect(annotations?.terms['phrase:1'].explanation).toBe('Humble surrender to the Guru.');
  });

  it('gives no annotations when the backend cannot annotate the shabad', async () => {
    mockFetch({ ok: false, status: 503, json: async () => ({}) });
    expect(await fetchShabadAnnotations(739)).toBeNull();
  });
});

describe('annotationIndex', () => {
  it('finds a verse by its English whatever the whitespace', () => {
    const index = annotationIndex(toShabadAnnotations(RESPONSE));
    // The page joins Sodh entries with a trailing space.
    const pageText = "As I keep washing the Guru's feet, I receive the Naam-water. ";
    expect(index.get(normalizeEnglish(pageText))?.map((o) => o.text)).toEqual(["the Guru's feet", 'Naam']);
  });
});

describe('placeOccurrences', () => {
  const [verse] = toShabadAnnotations(RESPONSE).verses;

  it('underlines the annotated words in the text the page shows', () => {
    const text = verse.english.pss as string;
    const placed = placeOccurrences(text, verse.occurrences.pss);
    expect(placed.map(({ start, end }) => text.slice(start, end))).toEqual(["the Guru's feet", 'Naam']);
  });

  it('finds the words again when the page text is spaced differently', () => {
    const text = "As I keep  washing the Guru's feet,\nI receive the Naam-water. ";
    const placed = placeOccurrences(text, verse.occurrences.pss);
    expect(placed.map(({ start, end }) => text.slice(start, end))).toEqual(["the Guru's feet", 'Naam']);
  });

  it('leaves out words the page text does not have', () => {
    expect(placeOccurrences('A different translation.', verse.occurrences.pss)).toEqual([]);
  });
});
