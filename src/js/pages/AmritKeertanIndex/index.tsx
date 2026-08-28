import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { DataTable, Icon, Skeleton } from '@sikhi-ui/core';
import type { DataTableColumn, DataTableRow } from '@sikhi-ui/core';
import PageLoader from '@/pages/PageLoader';
import BreadCrumb from '@/components/Breadcrumb';
import { TEXTS } from '@/constants';
import { ROUTES } from '@/routes';
import { pageView, trackEvent, ACTIONS } from '@/util/analytics';
import AmritKeertanIndexSkeleton from './AmritKeertanIndexSkeleton';
import { IAmritKeertanHeader } from './types';

interface AmritKeertanShabad {
  ShabadID: number;
  GurmukhiUni: string;
  WriterID?: number;
  WriterEnglish?: string;
}

const columns: DataTableColumn<DataTableRow>[] = [
  {
    header: 'Chapter',
    accessor: (row) => {
      if (row.isLoading) {
        return (
          <div aria-busy="true" aria-label="Loading chapter shabads" role="status">
            <Skeleton className="granth-index-skeleton__loading-chapter" variant="text" width="55%" />
          </div>
        );
      }
      if (row.shabadLink) {
        return (
          <Link
            href={row.shabadLink as string}
            style={{ textDecoration: 'none', color: 'inherit' }}
            onClick={() => trackEvent(ACTIONS.INDEX_ITEM_CLICKED, { index: 'amrit_keertan', item_type: 'shabad', item_id: row.shabadId as number })}
          >
            {row.name as string}
          </Link>
        );
      }
      return row.name as string;
    },
    width: '60%',
  },
  {
    header: 'Author',
    accessor: (row) => {
      if (row.isLoading) {
        return <Skeleton className="granth-index-skeleton__loading-author" variant="text" width="45%" />;
      }
      const writers = row.writers as Array<{ id: number; name: string }> | undefined;
      if (!writers?.length) return row.author as string || '';
      // Authors are display-only (non-clickable).
      return writers.map((w, i) => (
        <span key={w.id}>
          {i > 0 && ', '}
          {w.name}
        </span>
      ));
    },
    width: '40%',
  },
];

const AmritKeertanTable: React.FC<{ headers: IAmritKeertanHeader[] }> = ({ headers }) => {
  const [expandedChapters, setExpandedChapters] = useState<Set<number>>(new Set());
  const [chapterShabads, setChapterShabads] = useState<Record<number, AmritKeertanShabad[]>>({});
  const [loading, setLoading] = useState<Set<number>>(new Set());

  const toggleChapter = async (headerId: number) => {
    if (expandedChapters.has(headerId)) {
      setExpandedChapters((prev) => {
        const next = new Set(prev);
        next.delete(headerId);
        return next;
      });
      return;
    }

    // Fetch if not cached
    if (!chapterShabads[headerId]) {
      setLoading((prev) => new Set(prev).add(headerId));
      setExpandedChapters((prev) => new Set(prev).add(headerId));
      try {
        const res = await fetch(`${process.env.AMRIT_KEERTAN_API_URL}/index/${headerId}`);
        if (res.ok) {
          const data = await res.json();
          setChapterShabads((prev) => ({ ...prev, [headerId]: data.index }));
        }
      } catch (err) {
        console.error('Failed loading shabads for header', headerId);
      } finally {
        setLoading((prev) => {
          const next = new Set(prev);
          next.delete(headerId);
          return next;
        });
      }
    } else {
      setExpandedChapters((prev) => new Set(prev).add(headerId));
    }
  };

  const rows: DataTableRow[] = [];

  headers.forEach((header) => {
    const isExpanded = expandedChapters.has(header.HeaderID);
    const isLoading = loading.has(header.HeaderID);
    const shabads = chapterShabads[header.HeaderID] || [];

    if (isExpanded) {
      const writerMap = new Map<number, string>();
      shabads.forEach((s) => { if (s.WriterID && s.WriterEnglish) writerMap.set(s.WriterID, s.WriterEnglish); });
      const uniqueWriters = [...writerMap.entries()].map(([id, name]) => ({ id, name }));

      rows.push({
        key: `section-${header.HeaderID}`,
        isSection: true,
        isAccent: true,
        icon: <Icon name="arrow-right-waves-solid" className="sui-icon--sm granth-index__arrow--expanded" />,
        name: header.GurmukhiUni,
        writers: uniqueWriters,
        headerId: header.HeaderID,
      });

      if (isLoading) {
        rows.push({ key: `loading-${header.HeaderID}`, isLoading: true, name: '', author: '' });
      } else {
        shabads.forEach((shabad, i) => {
          rows.push({
            key: `shabad-${header.HeaderID}-${shabad.ShabadID}-${i}`,
            name: shabad.GurmukhiUni,
            writers: shabad.WriterID ? [{ id: shabad.WriterID, name: shabad.WriterEnglish || '' }] : undefined,
            shabadLink: `${ROUTES.AMRIT_KEERTAN}/shabads/${shabad.ShabadID}`,
            shabadId: shabad.ShabadID,
          });
        });
      }
      // Spacer after expanded section
      rows.push({ key: `spacer-after-${header.HeaderID}`, isSpacer: true });
    } else {
      rows.push({
        key: `collapsed-${header.HeaderID}`,
        isSpacer: true,
        spacerContent: (
          <button
            className="granth-index__collapsed-section"
            onClick={() => {
              trackEvent(ACTIONS.INDEX_SECTION_TOGGLED, { index: 'amrit_keertan', section: header.HeaderID, state: 'open' });
              toggleChapter(header.HeaderID);
            }}
          >
            <Icon name="arrow-right-waves-solid" className="sui-icon--sm" />
            {header.GurmukhiUni}
          </button>
        ),
      });
    }
  });

  return (
    <DataTable
      columns={columns}
      rows={rows}
      stickyHeader
      onRowClick={(row) => {
        if (row.isSection && row.headerId) {
          trackEvent(ACTIONS.INDEX_SECTION_TOGGLED, { index: 'amrit_keertan', section: row.headerId as number, state: 'close' });
          toggleChapter(row.headerId as number);
        }
      }}
    />
  );
};

const AmritKeertanIndex: React.FC = () => {
  const url = process.env.AMRIT_KEERTAN_API_URL ?? '';

  useEffect(() => {
    pageView(ROUTES.AMRIT_KEERTAN);
  }, []);

  return (
    <PageLoader url={url}>
      {({ data, loading: isLoading }: { data: { headers: IAmritKeertanHeader[] }, loading: boolean }) => (
        <div className="granth-index">
          <BreadCrumb links={[{ title: TEXTS.URIS.INDEX, url: ROUTES.BANI_INDEX }, { title: 'Amrit Keertan' }]} separator=" → " />
          {isLoading ? (
            <AmritKeertanIndexSkeleton columns={columns} />
          ) : (
            <AmritKeertanTable headers={data.headers} />
          )}
        </div>
      )}
    </PageLoader>
  );
};

export default AmritKeertanIndex;
