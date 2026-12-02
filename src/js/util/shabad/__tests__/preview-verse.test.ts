import { isRaagHeading, pickPreviewVerse, type PreviewVerse } from '../preview-verse';

// Real BaniDB lines.
const JAPJI = [
  'ੴ ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ ਨਿਰਭਉ ਨਿਰਵੈਰੁ ਅਕਾਲ ਮੂਰਤਿ ਅਜੂਨੀ ਸੈਭੰ ਗੁਰ ਪ੍ਰਸਾਦਿ ॥',
  '॥ ਜਪੁ ॥',
  'ਆਦਿ ਸਚੁ ਜੁਗਾਦਿ ਸਚੁ ॥',
  'ਹੈ ਭੀ ਸਚੁ ਨਾਨਕ ਹੋਸੀ ਭੀ ਸਚੁ ॥੧॥',
];

const shabad = (lines: string[]): PreviewVerse[] =>
  lines.map((unicode, i) => ({ verseId: i + 1, verse: { unicode } }) as PreviewVerse);

describe('isRaagHeading', () => {
  it.each([
    ['the ੴ mangal', JAPJI[0]],
    ['a bani title between dandas', '॥ ਜਪੁ ॥'],
    ['a raag/mehla heading', 'ਸੋਰਠਿ ਮਹਲਾ ੧ ਘਰੁ ੧ ਚਉਪਦੇ ॥'],
    ['a Dasam Granth heading', 'ਰਾਮਕਲੀ ਪਾਤਸਾਹੀ ੧੦ ॥'],
    ['the Dasam Granth opening', 'ਸ੍ਰੀ ਵਾਹਿਗੁਰੂ ਜੀ ਕੀ ਫਤਹ ॥'],
    ['a short structural label', 'ਸਲੋਕੁ ਮਃ ੧ ॥'],
  ])('treats %s as a heading', (_, line) => {
    expect(isRaagHeading(line)).toBe(true);
  });

  it.each([
    ['a verse ending in dandas', 'ਆਦਿ ਸਚੁ ਜੁਗਾਦਿ ਸਚੁ ॥'],
    ['a numbered verse', 'ਹੈ ਭੀ ਸਚੁ ਨਾਨਕ ਹੋਸੀ ਭੀ ਸਚੁ ॥੧॥'],
    ['a long verse that mentions a salok', 'ਸਲੋਕ ਪੜੈ ਸਭ ਜਗੁ ਸੁਣੈ ਗੁਰ ਕਾ ਸਬਦੁ ਕਮਾਇ ਕੈ ਜਨੁ ਤਰਿਆ ਸੰਸਾਰ ॥'],
    ['an empty line', ''],
  ])('keeps %s as a verse', (_, line) => {
    expect(isRaagHeading(line)).toBe(false);
  });
});

describe('pickPreviewVerse', () => {
  it("skips Japji Sahib's mangal and title for its first verse", () => {
    expect(pickPreviewVerse(shabad(JAPJI))?.verse?.unicode).toBe('ਆਦਿ ਸਚੁ ਜੁਗਾਦਿ ਸਚੁ ॥');
  });

  it('uses the highlighted verse, even a heading', () => {
    expect(pickPreviewVerse(shabad(JAPJI), '2')?.verse?.unicode).toBe('॥ ਜਪੁ ॥');
  });

  it('falls back to the first line when every line is a heading', () => {
    expect(pickPreviewVerse(shabad(JAPJI.slice(0, 2)))?.verse?.unicode).toBe(JAPJI[0]);
  });
});
