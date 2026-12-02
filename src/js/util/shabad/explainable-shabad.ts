import type { GurbaniVerse } from '@/types/shabad';
import { getShabadId } from '@/util/api/shabad';
import { pickPreviewVerse, verseGurmukhi, type PreviewVerse } from './preview-verse';

/** The shabad open on the page, as "Explain this Shabad" sends and shows it. */
export interface ExplainableShabad {
  shabadId: number;
  /** The verse (Gurmukhi unicode) the chat shows for it in place of the id:
   *  the highlighted verse, else the first verse past the headings. Null when
   *  the shabad's verses carry no text. */
  verse: string | null;
}

/** What of the page's shabad context this reads (see use-shabad-context). */
interface OpenShabad {
  type?: string;
  info: unknown;
  gurbani?: unknown[];
  highlight?: string | number;
  isMultiView?: boolean;
}

/**
 * The shabad "Explain this Shabad" applies to, or null when the page has no
 * single shabad to explain: before it loads, on an Ang or Multi View page
 * (many shabads), and on Sundar Gutka banis (where `getShabadId` returns the
 * baniID, not a shabad id).
 */
export function explainableShabad(
  shabadData: OpenShabad | null | undefined,
  { isSundarGutka }: { isSundarGutka: boolean },
): ExplainableShabad | null {
  if (!shabadData?.info || isSundarGutka) return null;
  if (shabadData.isMultiView || shabadData.type === 'ang') return null;
  const shabadId = getShabadId(shabadData.info as GurbaniVerse);
  if (!shabadId) return null;
  const highlight =
    shabadData.highlight != null && shabadData.highlight !== ''
      ? String(shabadData.highlight)
      : undefined;
  const line = pickPreviewVerse((shabadData.gurbani ?? []) as PreviewVerse[], highlight);
  return { shabadId, verse: (line && verseGurmukhi(line)) || null };
}

/** The Sundar Gutka test the shabad actions use: `shabadData.type` doesn't
 *  distinguish banis. */
export const isSundarGutkaPath = (pathname: string | null | undefined) =>
  !!pathname?.startsWith('/sundar-gutka/');
