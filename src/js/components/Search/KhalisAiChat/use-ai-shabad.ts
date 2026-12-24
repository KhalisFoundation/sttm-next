// The shabad details the Khalis AI chat cards show, fetched by banidb ShabadID.

import type { AiTranslationEntry, AiTranslationsResponse } from '@/types/ai-translations';
import type { GurbaniVerse, ShabadInfo } from '@/types/shabad';
import { useState, useEffect } from 'react';

/**
 * One shabad's first line + source + Ang + translation, hydrated by its banidb
 * ShabadID. Backs the related-shabads list.
 */
interface VerseDetail {
  verseId: string;
  shabadId: string;
  verse?: { unicode: string; gurmukhi: string };
  translation?: { en?: { bdb?: string } };
  source?: { english?: string };
  pageNo?: string;
  writer?: { english?: string };
  raag?: { unicode?: string; english?: string };
}

export function useAIShabadDetail(
  shabadId: string | null,
  preferVerseId: string | null = null,
): VerseDetail | null {
  const [detail, setDetail] = useState<VerseDetail | null>(null);
  useEffect(() => {
    if (!shabadId) {
      setDetail(null);
      return undefined;
    }
    let cancelled = false;
    fetch(`${process.env.API_URL}shabads/${shabadId}`)
      .then((r) => r.json())
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .then((d: any) => {
        if (cancelled) return;
        // Show the answer verse the AI used when known, else the first verse.
        const verses = d?.verses ?? [];
        const line =
          (preferVerseId &&
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            verses.find((v: any) => String(v.verseId) === preferVerseId)) ||
          verses[0];
        setDetail(
          line
            ? {
              verseId: String(line.verseId ?? ''),
              shabadId,
              verse: {
                unicode: line.verse?.unicode || '',
                gurmukhi: line.verse?.gurmukhi || '',
              },
              translation: { en: { bdb: line.translation?.en?.bdb || '' } },
              source: d.shabadInfo?.source,
              pageNo: line.pageNo,
              writer: d.shabadInfo?.writer,
              raag: d.shabadInfo?.raag,
            }
            : null,
        );
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      });
    return () => {
      cancelled = true;
    };
  }, [shabadId, preferVerseId]);
  return detail;
}

/**
 * Every line of one shabad, plus the writer / Ang that identify it. Powers the
 * answer message's shabad column (the AI's answer sits beside the full shabad
 * it was grounded in, rather than beside its first line alone).
 */
export interface ShabadLine {
  verseId: string;
  unicode: string;
  pageNo: string;
}

interface ShabadFull {
  lines: ShabadLine[];
  writer: string;
  ang: string;
}

export function useAIShabadFull(shabadId: string | null, groundedVerseId: string | null): ShabadFull | null {
  const [shabad, setShabad] = useState<ShabadFull | null>(null);
  useEffect(() => {
    if (!shabadId) {
      setShabad(null);
      return undefined;
    }
    let cancelled = false;
    fetch(`${process.env.API_URL}shabads/${shabadId}`)
      .then((r) => r.json())
      .then((d: { verses?: GurbaniVerse[]; shabadInfo?: ShabadInfo }) => {
        if (cancelled) return;
        const lines: ShabadLine[] = (d?.verses ?? []).map((v) => ({
          verseId: String(v.verseId ?? ''),
          unicode: v.verse?.unicode || v.verse?.gurmukhi || '',
          pageNo: String(v.pageNo ?? ''),
        }));
        // The heading cites the Ang the answer verse sits on; shabads can span
        // two Angs, so fall back to the shabad's first line.
        const grounded = groundedVerseId
          ? lines.find((line) => line.verseId === groundedVerseId)
          : undefined;
        setShabad({
          lines,
          writer: d?.shabadInfo?.writer?.english || '',
          ang: (grounded ?? lines[0])?.pageNo || '',
        });
      })
      .catch(() => {
        if (!cancelled) setShabad(null);
      });
    return () => {
      cancelled = true;
    };
  }, [shabadId, groundedVerseId]);
  return shabad;
}

/**
 * Prof Sahib Singh's full English translation for one verse, from the same
 * /api/ai-translations service the reading pane uses. Its `pss` entries are the
 * full translation (`pss-padarth` is the word-by-word pad arth, and
 * `pss_simple` the short version) — see ShabadContent's merge. Null while it
 * loads and whenever the service has nothing for the verse, so callers can fall
 * back to the default translation.
 */
export function useProfSahibSinghTranslation(verseId: string | null): string | null {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (!verseId) {
      setText(null);
      return undefined;
    }
    let cancelled = false;
    fetch('/api/ai-translations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // bani_type: "shabad" — these are always Gurbani shabads, never a
      // Sundar Gutka baani.
      body: JSON.stringify({ verse_id: [verseId], bani_type: 'shabad' }),
    })
      .then((r) => r.json())
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .then((data: AiTranslationsResponse) => {
        if (cancelled) return;
        const entries = data?.verses?.[verseId];
        if (!Array.isArray(entries)) {
          setText(null);
          return;
        }
        const full = entries
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .filter((entry: AiTranslationEntry) => entry?.type === 'pss' && entry.translation_text)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((entry: AiTranslationEntry) => entry.translation_text)
          .join(' ')
          .trim();
        setText(full || null);
      })
      .catch(() => {
        if (!cancelled) setText(null);
      });
    return () => {
      cancelled = true;
    };
  }, [verseId]);
  return text;
}
