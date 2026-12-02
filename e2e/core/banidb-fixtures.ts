// What the core tests expect to see, taken verbatim from BaniDB
// (api.banidb.com/v2). Gurbani doesn't change, so these only need updating if
// a test moves to another shabad, Ang or bani.

/** Searching "gmss" (first letters) finds this shabad first, at this line. */
export const SEARCH_QUERY = 'gmss';

/** /v2/shabads/1528 */
export const SHABAD = {
  id: 1528,
  ang: 394,
  writer: 'Guru Arjan Dev Ji',
  /** Every line of the shabad, in order, in Unicode. */
  lines: [
    "ਆਸਾ ਘਰੁ ੭ ਮਹਲਾ ੫ ॥",
    "ਹਰਿ ਕਾ ਨਾਮੁ ਰਿਦੈ ਨਿਤ ਧਿਆਈ ॥",
    "ਸੰਗੀ ਸਾਥੀ ਸਗਲ ਤਰਾਂਈ ॥੧॥",
    "ਗੁਰੁ ਮੇਰੈ ਸੰਗਿ ਸਦਾ ਹੈ ਨਾਲੇ ॥",
    "ਸਿਮਰਿ ਸਿਮਰਿ ਤਿਸੁ ਸਦਾ ਸਮੑਾਲੇ ॥੧॥ ਰਹਾਉ ॥",
    "ਤੇਰਾ ਕੀਆ ਮੀਠਾ ਲਾਗੈ ॥",
    "ਹਰਿ ਨਾਮੁ ਪਦਾਰਥੁ ਨਾਨਕੁ ਮਾਂਗੈ ॥੨॥੪੨॥੯੩॥",
  ],
  /** BaniDB's `navigation`: the shabads before and after it. */
  previous: { id: 1527, firstLine: "ਆਸਾ ਮਹਲਾ ੫ ਦੁਪਦਾ ੧ ॥", firstLineGurmukhi: "Awsw mhlw 5 dupdw 1 ]" },
  next: { id: 1529, firstLine: "ਆਸਾ ਮਹਲਾ ੫ ॥", firstLineGurmukhi: "Awsw mhlw 5 ]" },
} as const;

/** The line the search matched, which the shabad opens at (verse 18009). */
export const VERSE = {
  id: 18009,
  unicode: "ਗੁਰੁ ਮੇਰੈ ਸੰਗਿ ਸਦਾ ਹੈ ਨਾਲੇ ॥",
  /** The same line in the Gurbani Akhar font's letters, as the page draws it. */
  gurmukhi: "guru myrY sMig sdw hY nwly ]",
  /** `larivaar`: the words joined. */
  larivaarGurmukhi: "gurumyrYsMigsdwhYnwly]",
  /** `translation.en.bdb`, shown by default. */
  english: "My Guru is always with me, near at hand.",
  /** `translation.en.ms`, Dr. Manmohan Singh. */
  englishManmohanSingh: "The Guru is ever with and near me.",
  /** `translation.pu.ft`, the Fareedkot Teeka (Punjabi), in Unicode and in
   *  the Gurbani Akhar letters the page may draw it with. */
  punjabiFareedkot: "ਗੁਰੂ ਜੋ ਮਹਾਨ ਹਰੀ ਸਦਾ ਮੇਰੇ ਸੰਗੀ ਹੈ, ਸੋਈ ਮੇਰੇ (ਨਾਲੇ) ਸੰਗ ਮੇਂ ਹੈਂ॥",
  punjabiFareedkotGurmukhi: "gurU jo mhwn hrI sdw myry sMgI hY, soeI myry (nwly) sMg myN hYN]",
  /** `transliteration.english`, shown by default. */
  transliteration: "gur merai sa(n)g sadhaa hai naale ||",
  /** `transliteration.hindi`. */
  hindiTransliteration: "गुरु मेरै संगि सदा है नाले ॥",
} as const;

/** /v2/angs/{n}/G: the first line of the Angs around the shabad's. */
export const ANGS = {
  393: { firstLine: "ਜਿਸੁ ਭੇਟਤ ਲਾਗੈ ਪ੍ਰਭ ਰੰਗੁ ॥੧॥", firstLineGurmukhi: "ijsu Bytq lwgY pRB rMgu ]1]" },
  394: { firstLine: "ਲਾਲ ਜਵੇਹਰ ਭਰੇ ਭੰਡਾਰ ॥", firstLineGurmukhi: "lwl jvyhr Bry BMfwr ]" },
  395: {
    firstLine: "ਕਰਿ ਕਿਰਪਾ ਅਪੁਨੈ ਨਾਇ ਲਾਏ ਸਰਬ ਸੂਖ ਪ੍ਰਭ ਤੁਮਰੀ ਰਜਾਇ ॥ ਰਹਾਉ ॥",
    firstLineGurmukhi: "kir ikrpw ApunY nwie lwey srb sUK pRB qumrI rjwie ] rhwau ]",
  },
} as const;

/** /v2/banis/2: Japji Sahib, as Sundar Gutka shows it. */
export const JAPJI = {
  id: 2,
  /** The Sundar Gutka page's address for it. */
  slug: 'japujee-saahib',
  name: "ਜਪੁਜੀ ਸਾਹਿਬ",
  /** The Mool Mantar, its first line. */
  firstLine: "ੴ ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ ਨਿਰਭਉ ਨਿਰਵੈਰੁ ਅਕਾਲ ਮੂਰਤਿ ਅਜੂਨੀ ਸੈਭੰ ਗੁਰ ਪ੍ਰਸਾਦਿ ॥",
  firstLineGurmukhi: "<> siq nwmu krqw purKu inrBau inrvYru Akwl mUriq AjUnI sYBM gur pRswid ]",
  firstLineEnglish:
    "One Universal Creator God. The Name Is Truth. Creative Being Personified. No Fear. No Hatred. Image Of The Undying, Beyond Birth, Self-Existent. By Guru's Grace ~",
} as const;
