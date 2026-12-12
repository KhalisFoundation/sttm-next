import { TextDecoder as NodeTextDecoder, TextEncoder as NodeTextEncoder } from 'util';

import { streamShabadAnnotations, toShabadAnnotations, type AnnotationPhase, type ShabadAnnotations } from '../annotate-api';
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

  it('turns a garbled body into no annotations rather than throwing', () => {
    expect(toShabadAnnotations('nonsense')).toEqual({ shabadId: '', verses: [], terms: {}, pending: {} });
  });

  it('keeps an occurrence whose explanation is pending', () => {
    const annotations = toShabadAnnotations({
      ...RESPONSE,
      terms: { naam: RESPONSE.terms.naam },
      pending: { 'phrase:1': { label: "the Guru's feet", kind: 'anthropomorphism', gurmukhi: 'ਚਰਣ' } },
    });
    expect(annotations.verses[0].occurrences.pss.map((o) => o.termId)).toEqual(['phrase:1', 'naam']);
    expect(annotations.pending['phrase:1']).toEqual({ label: "the Guru's feet", kind: 'anthropomorphism', gurmukhi: 'ਚਰਣ' });
  });
});

// jsdom has no TextEncoder or TextDecoder; browsers do.
Object.assign(globalThis, { TextEncoder: NodeTextEncoder, TextDecoder: NodeTextDecoder });

// The response body as chunks that split lines anywhere, as a network may.
function streamed(events: unknown[], chunkSize = 7) {
  const text = events.map((event) => `${JSON.stringify(event)}\n`).join('');
  const bytes = new TextEncoder().encode(text);
  const chunks: Uint8Array[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) chunks.push(bytes.slice(i, i + chunkSize));
  return {
    ok: true,
    headers: { get: (name: string) => (name === 'content-type' ? 'application/x-ndjson; charset=utf-8' : null) },
    body: {
      getReader: () => ({
        read: async () => (chunks.length ? { done: false, value: chunks.shift() } : { done: true, value: undefined }),
      }),
    },
  };
}

const LISTED = {
  ...RESPONSE,
  verses: [{ ...RESPONSE.verses[0], occurrences: { pss: [RESPONSE.verses[0].occurrences.pss[1]], pss_simple: [] } }],
  terms: { naam: RESPONSE.terms.naam },
};
const IDENTIFIED = {
  ...RESPONSE,
  terms: { naam: RESPONSE.terms.naam },
  pending: { 'phrase:1': { label: "the Guru's feet", kind: 'anthropomorphism' } },
};

// Stands in for the browser's fetch, answering every request with `response`.
function mockFetch(response: unknown): jest.Mock {
  const fetchMock = jest.fn().mockResolvedValue(response);
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

async function collect(): Promise<{ annotations: ShabadAnnotations | null; phase: AnnotationPhase }[]> {
  const updates: { annotations: ShabadAnnotations | null; phase: AnnotationPhase }[] = [];
  await streamShabadAnnotations(739, (annotations, phase) => updates.push({ annotations, phase }));
  return updates;
}

describe('streamShabadAnnotations', () => {
  it('asks the proxied annotate endpoint for the stream', async () => {
    const fetchMock = mockFetch(streamed([{ type: 'complete', annotations: RESPONSE }]));
    await collect();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/khalis-ai/annotate');
    expect(init.headers.accept).toContain('application/x-ndjson');
    expect(JSON.parse(init.body)).toEqual({ shabadId: '739' });
  });

  it('reports the listed Terms, then the pending phrases, then the explanations', async () => {
    mockFetch(
      streamed([
        { type: 'progress', stage: 'listed', annotations: LISTED },
        { type: 'progress', stage: 'identified', annotations: IDENTIFIED },
        { type: 'complete', annotations: RESPONSE },
      ]),
    );
    const updates = await collect();
    expect(updates.map((update) => update.phase)).toEqual(['identifying', 'explaining', 'done']);
    expect(Object.keys(updates[0].annotations?.terms ?? {})).toEqual(['naam']);
    expect(Object.keys(updates[1].annotations?.pending ?? {})).toEqual(['phrase:1']);
    expect(updates[2].annotations?.terms['phrase:1'].explanation).toBe('Humble surrender to the Guru.');
  });

  it('keeps the listed Terms when the phrases cannot be explained', async () => {
    mockFetch(
      streamed([
        { type: 'progress', stage: 'identified', annotations: IDENTIFIED },
        { type: 'failed', annotations: LISTED },
      ]),
    );
    const last = (await collect()).at(-1);
    expect(last?.phase).toBe('failed');
    expect(last?.annotations?.verses[0].occurrences.pss.map((o) => o.termId)).toEqual(['naam']);
  });

  it('drops the pending phrases when the stream is cut off', async () => {
    mockFetch(
      streamed([{ type: 'progress', stage: 'identified', annotations: IDENTIFIED }]),
    );
    const last = (await collect()).at(-1);
    expect(last?.phase).toBe('failed');
    expect(last?.annotations?.pending).toEqual({});
    expect(last?.annotations?.verses[0].occurrences.pss.map((o) => o.termId)).toEqual(['naam']);
  });

  it('takes a plain JSON answer as the final annotations', async () => {
    mockFetch({
      ok: true,
      headers: { get: () => 'application/json' },
      body: {},
      json: async () => RESPONSE,
    });
    const updates = await collect();
    expect(updates.map((update) => update.phase)).toEqual(['done']);
  });

  it('reports a failure with no annotations when the backend cannot annotate the shabad', async () => {
    mockFetch({ ok: false, status: 503, json: async () => ({}) });
    expect(await collect()).toEqual([{ annotations: null, phase: 'failed' }]);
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
