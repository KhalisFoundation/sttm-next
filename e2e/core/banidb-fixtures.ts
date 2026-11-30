// What the core tests expect to see, taken verbatim from BaniDB
// (api.banidb.com/v2/shabads/1528). Gurbani doesn't change, so these only
// need updating if the test moves to another shabad.

/** Searching "gmss" (first letters) finds this shabad first, at this line. */
export const SEARCH_QUERY = 'gmss';

export const SHABAD = {
  id: 1528,
  ang: 394,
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
} as const;

/** The line the search matched, which the shabad opens at. */
export const VERSE = {
  id: 18009,
  unicode: "ਗੁਰੁ ਮੇਰੈ ਸੰਗਿ ਸਦਾ ਹੈ ਨਾਲੇ ॥",
  /** The same line in the Gurbani Akhar font's letters, as the page draws it. */
  gurmukhi: "guru myrY sMig sdw hY nwly ]",
  english: "My Guru is always with me, near at hand.",
} as const;
