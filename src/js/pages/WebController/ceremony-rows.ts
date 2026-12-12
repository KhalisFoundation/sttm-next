// Some ceremonies (e.g. Anand Karaj id 1) interleave description-only
// rows that have no gurmukhi/unicode content — the title and body
// live as raw HTML inside translation.en.bdb (e.g. "<h1>Why
// Laavan?</h1><div>…</div>"). Desktop's Realm-backed loader skips
// these; the HTTP API surfaces them. Promote the <h1> title into
// gurmukhi/unicode so the row renders as a section label in the
// verse list instead of escaped HTML markup.
export const normalizeCeremonyRows = (data: { verses?: unknown[] }): unknown[] => {
  const ceremonyInfo = (data as {
    ceremonyInfo?: {
      unicode?: string;
      gurmukhi?: string;
      english?: string;
      en?: string;
      hindi?: string;
      hi?: string;
      ipa?: string;
      ur?: string;
    };
  }).ceremonyInfo;
  const ceremonyTitleUnicode = ceremonyInfo?.unicode;
  const ceremonyTitleGurmukhi = ceremonyInfo?.gurmukhi;
  const ceremonyTitleTransliteration = {
    english: ceremonyInfo?.english ?? ceremonyInfo?.en,
    en: ceremonyInfo?.en ?? ceremonyInfo?.english,
    hindi: ceremonyInfo?.hindi ?? ceremonyInfo?.hi,
    hi: ceremonyInfo?.hi ?? ceremonyInfo?.hindi,
    ipa: ceremonyInfo?.ipa,
    ur: ceremonyInfo?.ur,
  };
  return (data.verses ?? []).map((row: unknown, idx: number) => {
    const r = row as {
      verse?: {
        verse?: { gurmukhi?: unknown; unicode?: unknown };
        translation?: { en?: { bdb?: unknown } };
      };
    };
    const v = r?.verse?.verse;
    if (!v) return row;
    // First row of the ceremony is the title — the verses API returns
    // its gurmukhi but leaves unicode null. Fall back to
    // ceremonyInfo.unicode so the row actually renders under the
    // `unicode={true}` GurbaniVerseList flag.
    if (idx === 0 && v.unicode == null && (ceremonyTitleUnicode || ceremonyTitleGurmukhi)) {
      const rTL = r as {
        verse?: { transliteration?: Record<string, unknown> };
      };
      const currentTransliteration = rTL.verse?.transliteration ?? {};
      return {
        ...r,
        verse: {
          ...r.verse,
          verse: {
            ...v,
            unicode: ceremonyTitleUnicode ?? v.gurmukhi ?? '',
            gurmukhi: v.gurmukhi ?? ceremonyTitleGurmukhi ?? '',
          },
          transliteration: {
            ...ceremonyTitleTransliteration,
            ...currentTransliteration,
          },
        },
      };
    }
    if (v.gurmukhi != null || v.unicode != null) return row;
    const html = String(r?.verse?.translation?.en?.bdb ?? '');
    const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : '';
    if (!title) return row;
    const body = html
      .replace(/<h1[^>]*>[\s\S]*?<\/h1>/i, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return {
      ...r,
      // Mark the row as a description-only section label so the
      // verse-click emit sends it by position only — synthetic
      // verseIds 1/2/3 would otherwise land on real verses on the
      // desktop side.
      isDescription: true,
      verse: {
        ...r.verse,
        verse: { gurmukhi: title, unicode: title },
        translation: {
          ...r.verse?.translation,
          en: { ...r.verse?.translation?.en, bdb: body },
        },
      },
    };
  });
};
