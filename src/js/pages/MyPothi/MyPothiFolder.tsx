'use client';

import type { GurbaniVerse } from '@/types/shabad';
import React, { useEffect, useMemo, useState } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { Divider, Icon, PrimaryButton } from '@khalisfoundation/sikhi-ui';
import { buildApiUrl } from '@sttm/banidb';

import { ROUTES } from '@/routes';
import { PothiToc, tocId } from '@/components/PothiToc';
import type { PothiFolder, PothiItem } from '@/features/pothi/pothiSlice';
import type { Folder as SgFolder, FoldersState } from '@/features/folders/foldersSlice';
import { versesToGurbani } from '@/util/gurbani/verses-to-gurbani';

type UnifiedFolder = PothiFolder | SgFolder;
import Meta from '@/components/Meta';
import Baani from '@/components/Baani';
import PothiReaderSkeleton from '@/components/PothiReaderSkeleton';

interface Props {
  folderId: string;
}

// Single shabad section returned by the multi-shabad API.
interface ShabadSection {
  shabadInfo: GurbaniVerse;
  navigation?: { previous?: number | string; next?: number | string; current?: number | string };
  verses: GurbaniVerse[];
}

// Single bani response from the banis API.
interface BaniSection {
  baniInfo: { baniName?: string } & Record<string, unknown>;
  verses: GurbaniVerse[];
}

const MyPothiFolder: React.FC<Props> = ({ folderId }) => {
  const router = useRouter();
  // Folder lookup spans BOTH slices — MyPothi-owned (pothi slice) and
  // Sundar Gutka (folders slice) — so opening "the whole Pothi" works
  // for either source.
  const pothiFolder = useAppSelector(
    (state) =>
      (state.pothi?.folders ?? []).find((f: PothiFolder) => f.id === folderId) ??
      null,
  ) as PothiFolder | null;
  const sgFolder = useSelector(
    (state: { folders?: FoldersState }) =>
      state.folders?.folders?.find((f) => f.id === folderId) ?? null,
  ) as SgFolder | null;
  const folder: UnifiedFolder | undefined = pothiFolder ?? sgFolder ?? undefined;

  const items = useMemo<PothiItem[]>(
    () => (folder?.items as PothiItem[]) ?? [],
    [folder],
  );
  const shabadItems = useMemo(
    () => items.filter((i): i is Extract<PothiItem, { type: 'shabad' }> => i.type === 'shabad'),
    [items],
  );
  const baniItems = useMemo(
    () => items.filter((i): i is Extract<PothiItem, { type: 'bani' }> => i.type === 'bani'),
    [items],
  );

  // Display settings — same Redux signals ListOfShabads consumes so
  // the rendered shabads/banis pick up the user's reading prefs.
  const splitView = useAppSelector((state) => state.splitView);
  const translationLanguages = useAppSelector((state) => state.translationLanguages);
  const transliterationLanguages = useAppSelector((state) => state.transliterationLanguages);
  const steekLanguages = useAppSelector((state) => state.steekLanguages);
  const englishTranslationLanguages = useAppSelector((state) => state.englishTranslationLanguages);
  const hindiTranslationLanguages = useAppSelector((state) => state.hindiTranslationLanguages);
  const larivaarAssist = useAppSelector((state) => state.larivaarAssist);
  const larivaar = useAppSelector((state) => state.larivaar);
  const unicode = useAppSelector((state) => state.unicode);
  const fontSize = useAppSelector((state) => state.fontSize);
  const lineHeight = useAppSelector((state) => state.lineHeight);
  const transliterationFontSize = useAppSelector((state) => state.transliterationFontSize);
  const translationFontSize = useAppSelector((state) => state.translationFontSize);
  const fontFamily = useAppSelector((state) => state.fontFamily);
  const centerAlignGurbani = useAppSelector((state) => state.centerAlignGurbani);
  const readingMode = useAppSelector((state) => state.readingMode);
  const visraams = useAppSelector((state) => state.visraams);
  const visraamStyle = useAppSelector((state) => state.visraamStyle);
  const sgBaaniLength = useAppSelector((state) => state.sgBaaniLength);
  const fullScreenMode = useAppSelector((state) => state.fullScreenMode);

  // Fetched payloads are keyed by id (shabadId for shabads, baaniId for
  // banis) so the render loop can interleave them in stored item order
  // without keeping arrays in sync.
  const [shabadsById, setShabadsById] = useState<Record<string, ShabadSection> | null>(null);
  const [banisById, setBanisById] = useState<Record<string, BaniSection> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const shabadCount = shabadItems.length;
  const baniCount = baniItems.length;

  useEffect(() => {
    if (!folder) return;
    setShabadsById(null);
    setBanisById(null);
    setError(null);

    let cancelled = false;

    if (shabadCount > 0) {
      const ids = shabadItems.map((s) => s.shabadId).join(',');
      const url = encodeURI(
        buildApiUrl({ id: ids as unknown as number, API_URL: process.env.API_URL }),
      );
      fetch(url)
        .then((r) => r.json())
        .then((data) => {
          if (cancelled) return;
          const map: Record<string, ShabadSection> = {};
          if (Array.isArray(data?.shabads)) {
            for (const s of data.shabads) {
              const sid = String(s?.shabadInfo?.shabadId ?? s?.shabadId);
              if (sid) map[sid] = {
                shabadInfo: s.shabadInfo,
                navigation: s.navigation,
                verses: s.verses,
              };
            }
          } else if (data?.shabadInfo && data?.verses) {
            const sid = String(data.shabadInfo.shabadId ?? shabadItems[0]?.shabadId);
            map[sid] = {
              shabadInfo: data.shabadInfo,
              navigation: data.navigation,
              verses: data.verses,
            };
          }
          setShabadsById(map);
        })
        .catch(() => {
          if (cancelled) return;
          setError('Failed to load shabads.');
          setShabadsById({});
        });
    } else {
      setShabadsById({});
    }

    if (baniCount > 0) {
      Promise.all(
        baniItems.map((b) =>
          fetch(`${process.env.BANIS_API_URL}/${b.baaniId}`)
            .then((r) => r.json())
            .then((data) => ({ baaniId: b.baaniId, data })),
        ),
      )
        .then((results) => {
          if (cancelled) return;
          const map: Record<string, BaniSection> = {};
          for (const { baaniId, data } of results) {
            map[String(baaniId)] = {
              baniInfo: data.baniInfo,
              verses: data.verses ?? [],
            };
          }
          setBanisById(map);
        })
        .catch(() => {
          if (cancelled) return;
          setError((prev) => prev ?? 'Failed to load banis.');
          setBanisById({});
        });
    } else {
      setBanisById({});
    }

    return () => {
      cancelled = true;
    };
  }, [folder?.id, shabadCount, baniCount]);

  if (!folder) {
    return (
      <div className="my-pothi">
        <header className="my-pothi__header">
          <div>
            <h1 className="my-pothi__title">Pothi not found</h1>
            <p className="my-pothi__subtitle">
              This Pothi may have been deleted, or the link is incorrect.
            </p>
          </div>
          <PrimaryButton
            variant="default"
            size="base"
            onClick={() => router.push(ROUTES.MY_POTHI)}
          >
            <Icon name="arrow-left" size={18} />
            <span>Back to Pothis</span>
          </PrimaryButton>
        </header>
      </div>
    );
  }

  const isLoading =
    (shabadCount > 0 && shabadsById === null) ||
    (baniCount > 0 && banisById === null);
  const isEmpty = items.length === 0;

  const baniProps = {
    type: 'shabad' as const,
    splitView,
    translationLanguages,
    transliterationLanguages,
    steekLanguages,
    englishTranslationLanguages,
    hindiTranslationLanguages,
    larivaarAssist,
    larivaar,
    unicode,
    fontSize,
    lineHeight,
    transliterationFontSize,
    translationFontSize,
    fontFamily,
    centerAlignGurbani,
    visraams,
    visraamStyle,
    sgBaaniLength,
    showFullScreen: fullScreenMode,
  };

  return (
    <div className="my-pothi-reader">
      <header className="my-pothi-reader__header">
        <Link href={ROUTES.MY_POTHI} className="my-pothi__back">
          <Icon name="arrow-left" size={14} />
          <span>All Pothis</span>
        </Link>
        <div className="my-pothi-reader__title-row">
          <h1 className="my-pothi__title">{folder.name}</h1>
          <span className="my-pothi__subtitle">
            {shabadCount} shabad{shabadCount === 1 ? '' : 's'} ·{' '}
            {baniCount} bani{baniCount === 1 ? '' : 's'}
          </span>
        </div>
      </header>

      {isEmpty && (
        <div className="my-pothi__empty">
          <h3>Nothing in this Pothi yet</h3>
          <p>Add shabads or banis to start reading.</p>
        </div>
      )}

      {isLoading && !isEmpty && (
        <PothiReaderSkeleton
          itemCount={items.length}
          label={`Loading ${items.length} Pothi ${items.length === 1 ? 'item' : 'items'}`}
        />
      )}

      {error && <p className="my-pothi-reader__error">{error}</p>}

      {!isLoading && !isEmpty && (
        <section className="my-pothi-reader__section">
          {items.map((item, idx) => {
            const divider = idx > 0 && (
              <Divider
                key={`div-${item.id}`}
                variant="fade"
                className="my-pothi-reader__item-divider"
              />
            );

            if (item.type === 'shabad') {
              const section = shabadsById?.[String(item.shabadId)];
              if (!section) return divider;
              return (
                <React.Fragment key={item.id}>
                  {divider}
                  <article
                    id={tocId(item.id)}
                    className="my-pothi-reader__item"
                  >
                    <Meta
                      isArrowsHidden={true}
                      isUnicode={unicode}
                      info={section.shabadInfo}
                      nav={section.navigation}
                      type="shabad"
                      translationLanguages={translationLanguages}
                      transliterationLanguages={transliterationLanguages}
                    />
                    <div id="shabad" className="shabad display display-shabad">
                      <div className="shabad-container">
                        <Baani
                          {...baniProps}
                          isScroll={false}
                          gurbani={section.verses}
                          highlight={item.verseId}
                          isSundarGutkaRoute={false}
                          isParagraphMode={false}
                          isReadingMode={readingMode}
                        />
                      </div>
                    </div>
                  </article>
                </React.Fragment>
              );
            }

            const section = banisById?.[String(item.baaniId)];
            if (!section) return divider;
            const name =
              item.name || section.baniInfo?.baniName || item.title || 'Bani';
            return (
              <React.Fragment key={item.id}>
                {divider}
                <article
                  id={tocId(item.id)}
                  className="my-pothi-reader__item"
                >
                  <div id="metadata" className="metadata-shabad my-pothi-reader__bani-meta">
                    <div className="meta">
                      <h2 className="my-pothi-reader__bani-name">{name}</h2>
                    </div>
                  </div>
                  <div id="shabad" className="shabad display display-shabad">
                    <div className="shabad-container">
                      <Baani
                        {...baniProps}
                        isScroll={false}
                        gurbani={versesToGurbani(
                          section.verses.filter(
                            (v: GurbaniVerse) =>
                              v?.mangalPosition !== 'above',
                          ),
                          '',
                        )}
                        highlight={undefined}
                        isSundarGutkaRoute={true}
                        isParagraphMode={false}
                        isReadingMode={readingMode}
                      />
                    </div>
                  </div>
                </article>
              </React.Fragment>
            );
          })}
        </section>
      )}

      {!isLoading && !isEmpty && <PothiToc items={items} />}
    </div>
  );
};

export default MyPothiFolder;
