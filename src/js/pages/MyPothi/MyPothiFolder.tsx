'use client';

import React, { useMemo } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { Icon, PrimaryButton } from '@khalisfoundation/sikhi-ui';

import { ROUTES } from '@/routes';
import { PothiItemsReader } from '@/components/PothiItemsReader';
import type { PothiFolder, PothiItem } from '@/features/pothi/pothiSlice';
import type { Folder as SgFolder, FoldersState } from '@/features/folders/foldersSlice';

type UnifiedFolder = PothiFolder | SgFolder;

interface Props {
  folderId: string;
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

  const shabadCount = shabadItems.length;
  const baniCount = baniItems.length;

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

      <PothiItemsReader items={items} />
    </div>
  );
};

export default MyPothiFolder;
