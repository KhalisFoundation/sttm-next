'use client';

import React, { useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';

import { PothiItemsReader } from '@/components/PothiItemsReader';
import type { PothiItem } from '@/features/pothi/pothiSlice';
import type { IMultipleShabadsProps } from '@/types/multiple-shabads';
import { parseMultiViewItems } from '@/util/url/to-multi-view-url';

// The shabads and banis picked in Multi View, read one after another.
export default function MultiViewReader() {
  const searchParams = useSearchParams();
  const param = searchParams?.get('items') ?? null;
  // Names for the contents list, from this device's Multi View list when it
  // still has them (a shared address may not).
  const picked = useSelector(
    (state: { multipleShabads?: IMultipleShabadsProps[] }) => state.multipleShabads ?? [],
  );
  const items = useMemo<PothiItem[]>(
    () =>
      parseMultiViewItems(param).map((item) => {
        const match = picked.find((entry) =>
          item.type === 'bani'
            ? entry.type === 'bani' && entry.baaniId === item.baaniId
            : entry.type !== 'bani' && entry.shabadId === item.shabadId,
        );
        if (!match) return item;
        const title = match.type === 'bani' ? match.title : match.verse;
        return title ? { ...item, title } : item;
      }),
    [param, picked],
  );
  const shabads = items.filter((item) => item.type === 'shabad').length;
  const banis = items.length - shabads;

  return (
    <div className="my-pothi-reader">
      <header className="my-pothi-reader__header">
        <div className="my-pothi-reader__title-row">
          <h1 className="my-pothi__title">Multi View</h1>
          <span className="my-pothi__subtitle">
            {shabads} shabad{shabads === 1 ? '' : 's'} · {banis} bani{banis === 1 ? '' : 's'}
          </span>
        </div>
      </header>
      {items.length === 0 ? (
        <div className="my-pothi__empty">
          <h3>Nothing to show</h3>
          <p>Add shabads or banis to Multi View, then choose Display.</p>
        </div>
      ) : (
        <PothiItemsReader items={items} />
      )}
    </div>
  );
}
