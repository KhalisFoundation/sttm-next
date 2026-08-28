'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useDispatch } from 'react-redux';
import { useRouter } from 'next/navigation';
import { Divider, Icon, PrimaryButton } from '@sikhi-ui/core';
import { buildApiUrl } from '@sttm/banidb';

import { ROUTES } from '@/routes';
import { PothiToc, tocId } from '@/components/PothiToc';
import { NameInputDialog } from '@/components/dialogs/NameInputDialog';
import {
  addClonedPothiFolder,
  type PothiFolder,
  type PothiItem,
} from '@/features/pothi/pothiSlice';
import { versesToGurbani } from '@/util/gurbani/verses-to-gurbani';
import {
  fetchPublicPothi,
  savePublicPothi,
  type PublicPothi,
} from '@/util/public-pothi-api';
import { useGetUser } from '@/hooks/use-get-user';
import { showToast } from '@/util';
import { trackEvent, ACTIONS } from '@/util/analytics';
import { IUser } from '@/types/user';

import Meta from '@/components/Meta';
import Baani from '@/components/Baani';
import PothiReaderSkeleton from '@/components/PothiReaderSkeleton';

interface Props {
  ownerId: string;
  folderId: string;
}

// Shapes mirror the MyPothiFolder reader — fetched shabads/banis are
// keyed by id so the render loop can interleave them in stored order.
interface ShabadSection {
  shabadInfo: any;
  navigation?: any;
  verses: any[];
}

interface BaniSection {
  baniInfo: any;
  verses: any[];
}

type FetchState = 'idle' | 'loading' | 'missing' | 'error' | 'ready';

const PublicPothiFolder: React.FC<Props> = ({ ownerId, folderId }) => {
  const router = useRouter();
  const dispatch = useDispatch();
  const { user } = useGetUser<IUser>();
  const isSignedIn = !!user?.nameID;

  // --- Server-owned public pothi shape ------------------------------
  const [publicPothi, setPublicPothi] = useState<PublicPothi | null>(null);
  const [fetchState, setFetchState] = useState<FetchState>('idle');
  const [saveBusy, setSaveBusy] = useState(false);
  // Save-as dialog: the user can rename the copy before it lands in MyPothi.
  const [isSaveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');

  useEffect(() => {
    let cancelled = false;
    setFetchState('loading');
    fetchPublicPothi(ownerId, folderId)
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setFetchState('missing');
          return;
        }
        setPublicPothi(data);
        setFetchState('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setFetchState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [ownerId, folderId]);

  const items: PothiItem[] = useMemo(
    () => publicPothi?.items ?? [],
    [publicPothi],
  );
  const shabadItems = useMemo(
    () => items.filter((i): i is Extract<PothiItem, { type: 'shabad' }> => i.type === 'shabad'),
    [items],
  );
  const baniItems = useMemo(
    () => items.filter((i): i is Extract<PothiItem, { type: 'bani' }> => i.type === 'bani'),
    [items],
  );

  // --- Display settings (mirror MyPothiFolder so prefs carry over) ---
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

  // --- Shabad + Bani fetch (same wire format as MyPothiFolder) -------
  const [shabadsById, setShabadsById] = useState<Record<string, ShabadSection> | null>(null);
  const [banisById, setBanisById] = useState<Record<string, BaniSection> | null>(null);
  const [contentError, setContentError] = useState<string | null>(null);

  const shabadCount = shabadItems.length;
  const baniCount = baniItems.length;

  useEffect(() => {
    if (fetchState !== 'ready') return;
    setShabadsById(null);
    setBanisById(null);
    setContentError(null);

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
          setContentError('Failed to load shabads.');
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
          setContentError((prev) => prev ?? 'Failed to load banis.');
          setBanisById({});
        });
    } else {
      setBanisById({});
    }

    return () => {
      cancelled = true;
    };
  }, [fetchState, folderId, shabadCount, baniCount]);

  // --- Save flow -----------------------------------------------------
  // Step 1: open the rename dialog (pre-filled with the shared name) so the
  // user can tweak the title before it lands in their collection.
  const handleOpenSave = () => {
    trackEvent(ACTIONS.PUBLIC_POTHI_SAVE_CLICKED, { signed_in: isSignedIn });
    if (!isSignedIn) {
      showToast('Sign in first to save this Pothi to your collection.');
      // Defer to existing login surface — keep this contained to the
      // share page for now; can integrate with the SSO redirect later.
      router.push(ROUTES.SYNC);
      return;
    }
    setSaveName(publicPothi?.name ?? '');
    setSaveOpen(true);
  };

  // Step 2: save the (possibly renamed) copy, drop it into the store so the
  // target page finds it without waiting for a resync, then navigate.
  const handleConfirmSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saveBusy) return;
    const name = saveName.trim();
    setSaveBusy(true);
    try {
      const created = await savePublicPothi(ownerId, folderId, name || undefined);
      // The clone has a fresh server-side id that isn't in Redux yet;
      // MyPothiFolder reads purely from the store, so seed it here.
      const cloned: PothiFolder = {
        id: created.id,
        name: created.name,
        source: 'mypothi',
        items: created.items as unknown as PothiItem[],
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
        ...(typeof created.isPublic === 'boolean'
          ? { isPublic: created.isPublic }
          : {}),
      };
      dispatch(addClonedPothiFolder(cloned));
      setSaveOpen(false);
      trackEvent(ACTIONS.PUBLIC_POTHI_SAVED, {});
      showToast('Saved to your Pothis.');
      // Small settle delay before navigating — gives the just-saved data a
      // beat to be ready and the toast a moment to register.
      await new Promise((resolve) => setTimeout(resolve, 600));
      router.push(`${ROUTES.MY_POTHI}/${created.id}`);
    } catch (err) {
      trackEvent(ACTIONS.PUBLIC_POTHI_SAVE_FAILED, {});
      showToast(
        err instanceof Error
          ? err.message
          : 'Could not save right now. Try again in a moment.',
      );
    } finally {
      setSaveBusy(false);
    }
  };

  // --- Early returns -------------------------------------------------
  if (fetchState === 'loading' || fetchState === 'idle') {
    return (
      <div className="my-pothi-reader">
        <PothiReaderSkeleton label="Loading shared Pothi" showHeader />
      </div>
    );
  }

  if (fetchState === 'missing') {
    return (
      <div className="my-pothi">
        <header className="my-pothi__header">
          <div>
            <h1 className="my-pothi__title">Pothi not available</h1>
            <p className="my-pothi__subtitle">
              This shared Pothi may have been made private, or the link is incorrect.
            </p>
          </div>
          <PrimaryButton
            variant="default"
            size="base"
            onClick={() => router.push(ROUTES.HOME)}
          >
            <Icon name="arrow-left" size={18} />
            <span>Go home</span>
          </PrimaryButton>
        </header>
      </div>
    );
  }

  if (fetchState === 'error') {
    return (
      <div className="my-pothi">
        <header className="my-pothi__header">
          <div>
            <h1 className="my-pothi__title">Couldn&rsquo;t load this Pothi</h1>
            <p className="my-pothi__subtitle">Check your connection and try again.</p>
          </div>
        </header>
      </div>
    );
  }

  const isContentLoading =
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
        <div className="my-pothi-reader__title-row">
          <h1 className="my-pothi__title">{publicPothi?.name}</h1>
          <span className="my-pothi__subtitle">
            {shabadCount} shabad{shabadCount === 1 ? '' : 's'} ·{' '}
            {baniCount} bani{baniCount === 1 ? '' : 's'} · Shared Pothi
          </span>
        </div>
        <div className="my-pothi-reader__actions">
          <PrimaryButton
            variant="default"
            size="sm"
            onClick={handleOpenSave}
            disabled={saveBusy || isEmpty}
            leftIcon={<Icon name="pothi" size={16} />}
          >
            {saveBusy ? 'Saving…' : 'Save to my Pothis'}
          </PrimaryButton>
        </div>
      </header>

      {isEmpty && (
        <div className="my-pothi__empty">
          <h3>This Pothi is empty</h3>
          <p>Nothing has been added yet.</p>
        </div>
      )}

      {isContentLoading && !isEmpty && (
        <PothiReaderSkeleton
          itemCount={items.length}
          label={`Loading ${items.length} Pothi ${items.length === 1 ? 'item' : 'items'}`}
        />
      )}

      {contentError && <p className="my-pothi-reader__error">{contentError}</p>}

      {!isContentLoading && !isEmpty && (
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
                  <article id={tocId(item.id)} className="my-pothi-reader__item">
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
            const name = item.name || section.baniInfo?.baniName || item.title || 'Bani';
            return (
              <React.Fragment key={item.id}>
                {divider}
                <article id={tocId(item.id)} className="my-pothi-reader__item">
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
                            (v: { mangalPosition?: string }) =>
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

      {!isContentLoading && !isEmpty && <PothiToc items={items} />}

      <NameInputDialog
        isOpen={isSaveOpen}
        title="Save to my Pothis"
        label="Pothi name"
        inputId="save-pothi-name"
        placeholder="e.g. Morning Nitnem"
        maxLength={50}
        value={saveName}
        onChange={setSaveName}
        onClose={() => setSaveOpen(false)}
        onSubmit={handleConfirmSave}
        submitLabel="Save"
        busyLabel="Saving…"
        submitIcon="check"
        busy={saveBusy}
        requireValue
      />
    </div>
  );
};

export default PublicPothiFolder;
