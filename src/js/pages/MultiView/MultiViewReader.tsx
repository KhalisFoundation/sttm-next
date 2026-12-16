'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { buildApiUrl } from '@sttm/banidb';

import ListOfShabads from '@/components/ShabadContent/ListOfShabads';
import ShabadSkeleton from '@/pages/Shabad/ShabadSkeleton';
import { versesToGurbani } from '@/util/gurbani/verses-to-gurbani';
import type { GurbaniVerse } from '@/types/shabad';
import { parseMultiViewItems } from '@/util/url/to-multi-view-url';

interface Section {
  shabadInfo: unknown;
  navigation?: unknown;
  verses: GurbaniVerse[];
  isBani?: boolean;
  // The verse to highlight (a shabad's).
  highlight?: number;
}

const getJSON = (url: string) =>
  fetch(url).then((response) => {
    if (!response.ok) throw new Error(`${response.status}`);
    return response.json();
  });

// The shabads of a multi-shabad answer by id (one shabad comes back on its own).
function shabadsById(data: any): Record<string, Section> {
  const list = Array.isArray(data?.shabads) ? data.shabads : data?.shabadInfo ? [data] : [];
  return Object.fromEntries(
    list.map((s: any) => [
      String(s.shabadInfo?.shabadId),
      { shabadInfo: s.shabadInfo, navigation: s.navigation, verses: s.verses ?? [] },
    ]),
  );
}

/**
 * Multi View with banis in it, read exactly like Multi View of shabads on the
 * shabad page: each shabad or bani in the list's order, with its own header.
 */
export default function MultiViewReader() {
  const searchParams = useSearchParams();
  const param = searchParams?.get('items') ?? null;
  const items = useMemo(() => parseMultiViewItems(param), [param]);
  const [sections, setSections] = useState<Section[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSections(null);
    setFailed(false);
    const shabadIds = [
      ...new Set(items.flatMap((item) => (item.type === 'shabad' ? [item.shabadId] : []))),
    ];
    const baniIds = [...new Set(items.flatMap((item) => (item.type === 'bani' ? [item.baaniId] : [])))];
    Promise.all([
      shabadIds.length
        ? getJSON(
            encodeURI(
              buildApiUrl({ id: shabadIds.join(',') as unknown as number, API_URL: process.env.API_URL }),
            ),
          ).then(shabadsById)
        : ({} as Record<string, Section>),
      Promise.all(
        baniIds.map((id) =>
          getJSON(`${process.env.BANIS_API_URL}/${id}`).then((data) => [String(id), data] as const),
        ),
      ).then((entries): Record<string, any> => Object.fromEntries(entries)),
    ])
      .then(([shabads, banis]) => {
        if (cancelled) return;
        setSections(
          items.flatMap((item): Section[] => {
            if (item.type === 'shabad') {
              const shabad = shabads[String(item.shabadId)];
              return shabad ? [{ ...shabad, highlight: item.verseId }] : [];
            }
            const bani = banis[String(item.baaniId)];
            if (!Array.isArray(bani?.verses)) return [];
            return [
              {
                shabadInfo: bani.baniInfo,
                // As on the bani's Sundar Gutka page.
                verses: versesToGurbani(
                  bani.verses.filter((verse: GurbaniVerse) => verse?.mangalPosition !== 'above'),
                ),
                isBani: true,
              },
            ];
          }),
        );
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [items]);

  if (failed) return <p className="multi-view__error">Couldn&apos;t load Multi View. Try again.</p>;
  if (!sections) return <ShabadSkeleton shabadCount={Math.max(items.length, 1)} />;

  const highlights = sections.map((section) => section.highlight ?? '').join(',');

  return <ListOfShabads type="shabad" shabads={sections} highlights={highlights} />;
}
