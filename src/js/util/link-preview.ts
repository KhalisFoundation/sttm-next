// Server-side helpers for rich link previews (Open Graph / Twitter cards).
// Used by content routes' `generateMetadata` so crawlers (Slack, WhatsApp, X,
// Facebook, iMessage) get the opening verse + translation instead of the
// generic site defaults. Pure/server-safe — no browser APIs, no client imports.
import type { Metadata } from 'next';
import { buildApiUrl } from '@sttm/banidb';
import {
  versesFromResponse,
  type RawVerse,
} from '@/pages/MyPothi/build-verse-preview';
import { baaniNameToIdMapper } from '@/pages/SundarGutka/utils/baani-name-to-id-mapper';
import type { SundarGutkaBaani } from '@/pages/SundarGutka/use-sundar-gutka';
import { toShapeableUnicode } from '@/util/gurbani/shapeable-unicode';
import {
  pickPreviewVerse,
  verseGurmukhi,
  type PreviewVerse,
} from '@/util/shabad/preview-verse';

const SITE = 'https://www.sikhitothemax.org';
// The STTM banner/logo shown as the preview image on every card.
const DEFAULT_OG_IMAGE = '/assets/images/sttm_banner.png';
const API_URL = process.env.API_URL;

type SearchParams = Record<string, string | string[] | undefined>;

const firstParam = (v: string | string[] | undefined): string =>
  (Array.isArray(v) ? v[0] : v) ?? '';

// The highlighted verse id from a `highlight` param. Multi-shabad URLs pass a
// comma-joined list (one id per shabad); preview the first.
const highlightId = (sp: SearchParams): string =>
  firstParam(sp.highlight).split(',')[0].trim();

// The verse's English translation: BaniDB canonical (bdb), then Manmohan Singh
// (ms) / Sant Singh Khalsa (ssk) fallbacks.
function verseEnglish(v: PreviewVerse): string {
  const en = v.translation?.en;
  if (!en) return '';
  const text = en.bdb ?? en.ms ?? en.ssk ?? Object.values(en)[0];
  return typeof text === 'string' ? text.trim() : '';
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { next: { revalidate: 86400 } });
  if (!res.ok) return null;
  return res.json();
}

// Build a card from a verse array. Previews the highlighted verse (when the URL
// carries one) or the first non-heading verse. `title` overrides the default
// (the previewed verse's Gurmukhi line); the description leads with that verse's
// English translation and falls back to its Gurmukhi.
function card(
  verses: RawVerse[],
  {
    title,
    url,
    highlightId,
  }: { title?: string; url?: string; highlightId?: string },
): Metadata {
  const verse = pickPreviewVerse(verses as PreviewVerse[], highlightId);
  if (!verse) return {};
  // The title and card draw in the system font, so reorder marks it can't shape.
  const gurmukhi = toShapeableUnicode(verseGurmukhi(verse));
  if (!gurmukhi) return {};
  const english = verseEnglish(verse);
  const t = `${title ? toShapeableUnicode(title) : gurmukhi} | SikhiToTheMax`;
  const description = english || gurmukhi;
  return {
    title: t,
    description,
    openGraph: {
      title: t,
      description,
      ...(url ? { url } : {}),
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: { title: t, description },
  };
}

// Static metadata for a content/index page: a specific title + description with
// the STTM logo image (so its card isn't the generic site default).
export function staticMetadata(title: string, description: string): Metadata {
  const t = `${title} | SikhiToTheMax`;
  return {
    title: t,
    description,
    openGraph: { title: t, description, images: [DEFAULT_OG_IMAGE] },
    twitter: { title: t, description },
  };
}

// Metadata for a private / user-specific / utility page: a title, plus
// robots noindex so it isn't crawled or indexed.
export function privateMetadata(title: string): Metadata {
  return {
    title: `${title} | SikhiToTheMax`,
    robots: { index: false, follow: false },
  };
}

// A card that isn't built from verses (e.g. a shared Pothi).
function plainCard(title: string, description: string, url?: string): Metadata {
  const t = `${title} | SikhiToTheMax`;
  return {
    title: t,
    description,
    openGraph: {
      title: t,
      description,
      ...(url ? { url } : {}),
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: { title: t, description },
  };
}

/** /explain/[shabadId] — the shabad's opening verse + translation. */
export async function explainMetadata(shabadId: string): Promise<Metadata> {
  if (!shabadId) return {};
  try {
    const data = await fetchJson(buildApiUrl({ id: Number(shabadId), API_URL }));
    if (!data) return {};
    return card(versesFromResponse(data), {
      url: `${SITE}/explain/${encodeURIComponent(shabadId)}`,
    });
  } catch {
    return {};
  }
}

/** /public/pothi/[ownerId]/[folderId] — a shared Pothi's name + item count. */
export async function publicPothiMetadata(
  ownerId: string,
  folderId: string,
): Promise<Metadata> {
  if (!ownerId || !folderId) return {};
  try {
    // Public endpoint — no auth needed (don't call fetchPublicPothi: it reads
    // localStorage for a bearer, which isn't available server-side).
    const base = (
      process.env.KHALIS_USER_STORE_API || 'http://localhost:3500'
    ).replace(/\/+$/, '');
    const res = await fetch(
      `${base}/public/folders/${encodeURIComponent(ownerId)}/${encodeURIComponent(folderId)}`,
      { next: { revalidate: 3600 } },
    );
    if (!res.ok) return {};
    const pothi = (await res.json()) as { name?: string; items?: unknown[] };
    if (!pothi?.name) return {};
    const count = Array.isArray(pothi.items) ? pothi.items.length : 0;
    const description = `A shared Pothi on SikhiToTheMax${
      count ? ` — ${count} shabad${count === 1 ? '' : 's'} & banis` : ''
    }.`;
    return plainCard(
      pothi.name,
      description,
      `${SITE}/public/pothi/${encodeURIComponent(ownerId)}/${encodeURIComponent(folderId)}`,
    );
  } catch {
    return {};
  }
}

/** /shabad?id= — opening Gurmukhi line + English translation. */
export async function shabadMetadata(sp: SearchParams): Promise<Metadata> {
  const id = firstParam(sp.id);
  if (!id) return {};
  try {
    const data = await fetchJson(buildApiUrl({ id: Number(id), API_URL }));
    if (!data) return {};
    return card(versesFromResponse(data), {
      url: `${SITE}/shabad?id=${encodeURIComponent(id)}`,
      highlightId: highlightId(sp),
    });
  } catch {
    return {};
  }
}

/** /ang?ang=&source= — first verse on the page + translation. */
export async function angMetadata(sp: SearchParams): Promise<Metadata> {
  const ang = firstParam(sp.ang) || '1';
  const source = firstParam(sp.source) || 'G';
  try {
    const data = await fetchJson(
      buildApiUrl({
        ang: Number(ang),
        source: source as Parameters<typeof buildApiUrl>[0]['source'],
        API_URL,
      }),
    );
    if (!data) return {};
    return card(versesFromResponse(data), {
      title: `Ang ${ang}`,
      url: `${SITE}/ang?ang=${encodeURIComponent(ang)}&source=${encodeURIComponent(source)}`,
      highlightId: highlightId(sp),
    });
  } catch {
    return {};
  }
}

/** /hukamnama?date= — the day's Hukamnama opening verse + translation. */
export async function hukamnamaMetadata(sp: SearchParams): Promise<Metadata> {
  const date = firstParam(sp.date) || 'today';
  try {
    // buildApiUrl's `hukam` is a numeric id; the day's Hukamnama is date-based,
    // so hit the date endpoint directly (…/v2/hukamnamas/{today|YYYY/MM/DD}).
    // Validate the date (slashes are path separators, so no encodeURIComponent)
    // to keep the path well-formed and reject anything unexpected.
    const safeDate = /^(today|\d{4}\/\d{1,2}\/\d{1,2})$/.test(date)
      ? date
      : 'today';
    const base = (API_URL ?? '').replace(/\/$/, '');
    const data = await fetchJson(`${base}/hukamnamas/${safeDate}`);
    if (!data) return {};
    return card(versesFromResponse(data), {
      title: 'Hukamnama',
      url: `${SITE}/hukamnama${date !== 'today' ? `?date=${encodeURIComponent(date)}` : ''}`,
    });
  } catch {
    return {};
  }
}

/** /amrit-keertan/shabads/[shabadId] — first verse + translation. */
export async function amritKeertanMetadata(shabadId: string): Promise<Metadata> {
  if (!shabadId) return {};
  try {
    const data = await fetchJson(
      `${process.env.AMRIT_KEERTAN_SHABADS_API_URL}/${encodeURIComponent(shabadId)}`,
    );
    if (!data) return {};
    return card(versesFromResponse(data), {
      url: `${SITE}/amrit-keertan/shabads/${encodeURIComponent(shabadId)}`,
    });
  } catch {
    return {};
  }
}

/**
 * /sundar-gutka/[...subpath] — a Bani. The subpath is a numeric id or a
 * dash-cased transliterated name; a name is resolved to an id via the banis
 * list first, then the bani is fetched for its opening verse + translation.
 */
export async function sundarGutkaMetadata(subpath: string[]): Promise<Metadata> {
  const key = subpath?.[0];
  if (!key) return {};
  try {
    let id: number | string | undefined = /^\d+$/.test(key) ? key : undefined;
    if (id === undefined) {
      const list = (await fetchJson(`${process.env.BANIS_API_URL}`)) as
        | SundarGutkaBaani[]
        | { rows?: SundarGutkaBaani[] }
        | null;
      const banies = Array.isArray(list) ? list : (list?.rows ?? []);
      id = baaniNameToIdMapper(banies, key);
    }
    if (id === undefined) return {};
    const data = await fetchJson(`${process.env.BANIS_API_URL}/${id}`);
    if (!data) return {};
    // Use the Unicode bani name — baniInfo.gurmukhi is Akhar/ASCII-encoded and
    // would render as latin gibberish in a link preview.
    const info = (data as { baniInfo?: { unicode?: string } }).baniInfo;
    return card(
      versesFromResponse(data).filter((v) => v?.mangalPosition !== 'above'),
      {
        title: info?.unicode,
        url: `${SITE}/sundar-gutka/${encodeURIComponent(key)}`,
      },
    );
  } catch {
    return {};
  }
}
