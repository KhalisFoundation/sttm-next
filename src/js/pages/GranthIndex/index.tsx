import React, { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation';
import { DataTable, Badge, Icon, useIsMobile } from '@sikhi-ui/core';
import type { DataTableColumn, DataTableRow } from '@sikhi-ui/core';
import { pageView, toAngURL } from '@/util';
import { trackEvent, ACTIONS } from '@/util/analytics';
import { granthIndices } from '../BaniIndex/constants/raag-indices';
import type { GranthIndex as GranthIndexType, GranthSection } from '../BaniIndex/constants/raag-indices';
import { scrollToHash } from '../BaniIndex/util';
import BreadCrumb from '@/components/Breadcrumb';
import { TEXTS } from '@/constants';
import { ROUTES } from '@/routes';
import { getGranthIndex } from './util/get-granth-index';

function buildRows(
  sections: GranthSection[],
  source: string,
  expandedSections: Set<string>,
  toggleSection: (title: string) => void
): DataTableRow[] {
  const rows: DataTableRow[] = [];
  let prevWasExpanded = false;

  sections.forEach((section) => {
    const lowestAng = Math.min(...section.entries.map((e) => e.pages[0]));
    const highestAng = Math.max(...section.entries.map((e) => e.pages[1]));
    const allContributors = [...new Set(section.entries.flatMap((e) => e.contributors || []))].join(', ');
    const isExpanded = expandedSections.has(section.title);

    if (isExpanded) {
      if (prevWasExpanded) {
        rows.push({ key: `spacer-before-${section.title}`, isSpacer: true });
      }

      rows.push({
        key: `section-${section.title}`,
        isSection: true,
        isAccent: true,
        icon: <Icon name="arrow-right-waves-solid" className="sui-icon--sm granth-index__arrow--expanded" />,
        name: section.title,
        angRange: [lowestAng, highestAng] as [number, number],
        contributors: allContributors,
        sectionTitle: section.title,
      });

      section.entries.forEach((entry) => {
        rows.push({
          key: `entry-${entry.name}-${entry.pages[0]}`,
          name: entry.name,
          angRange: entry.pages,
          contributors: entry.contributors?.join(', ') || '',
          highlight: entry.highlight,
          source,
        });
      });
      prevWasExpanded = true;
    } else {
      prevWasExpanded = false;
      rows.push({
        key: `collapsed-${section.title}`,
        isSpacer: true,
        spacerContent: (
          <button
            className="granth-index__collapsed-section"
            onClick={() => {
              trackEvent(ACTIONS.INDEX_SECTION_TOGGLED, { index: 'granth', section: section.title, state: 'open' });
              toggleSection(section.title);
            }}
          >
            <Icon name="arrow-right-waves-solid" className="sui-icon--sm" />
            {section.title}
          </button>
        ),
      });
    }
  });
  return rows;
}

function makeColumns(source: string, isMobile: boolean): DataTableColumn<DataTableRow>[] {
  const hasContributors = source === 'G';
  const cols: DataTableColumn<DataTableRow>[] = [
    {
      header: 'Bani or Raga',
      accessor: (row) => {
        const pages = row.angRange as [number, number] | undefined;
        const name = row.name as string;
        // Section header rows (e.g. raag titles) aren't a bani themselves
        // and shouldn't deep-link — leave those as plain text.
        if (!pages || row.isSection) return name;
        const [from] = pages;
        const src = (row.source as string) || source;
        return (
          <Link
            href={toAngURL({ ang: from, source: src, highlight: row.highlight as number })}
            className="granth-index__bani-link"
            onClick={(e) => {
              e.stopPropagation();
              trackEvent(ACTIONS.INDEX_ITEM_CLICKED, { index: 'granth', item_type: 'bani', item_id: from });
            }}
          >
            {name}
          </Link>
        );
      },
      width: isMobile ? '35%' : (hasContributors ? '30%' : '40%'),
    },
    {
      header: 'Ang(s)',
      accessor: (row) => {
        const pages = row.angRange as [number, number] | undefined;
        if (!pages) return null;
        const [from, to] = pages;
        const src = (row.source as string) || source;
        return (
          <span className="granth-index__ang-range">
            <Link href={toAngURL({ ang: from, source: src, highlight: row.highlight as number })} onClick={(e) => { e.stopPropagation(); trackEvent(ACTIONS.INDEX_ITEM_CLICKED, { index: 'granth', item_type: 'ang', item_id: from }); }}>
              <Badge variant="secondary" size="xs" shape="rounded" className={`granth-index__ang-range__badge ${row.isSection ? 'granth-index__ang-range__badge--accent' : ''}`}>{from}</Badge>
            </Link>
            <Icon name="right-arrow" className="sui-icon--xs" />
            <Link href={toAngURL({ ang: to, source: src })} onClick={(e) => { e.stopPropagation(); trackEvent(ACTIONS.INDEX_ITEM_CLICKED, { index: 'granth', item_type: 'ang', item_id: to }); }}>
              <Badge variant="secondary" size="xs" shape="rounded" className={`granth-index__ang-range__badge ${row.isSection ? 'granth-index__ang-range__badge--accent' : ''}`}>{to}</Badge>
            </Link>
          </span>
        );
      },
      width: '200px',
    },
  ];

  if (hasContributors) {
    cols.push({
      header: 'Author(s)',
      accessor: (row) => {
        const names = (row.contributors as string || '').split(', ').filter(Boolean);
        // Authors are display-only (non-clickable).
        return names.map((name, i) => (
          <span key={name}>
            {i > 0 && ', '}
            {name}
          </span>
        ));
      },
      width: isMobile ? '40%' : '50%',
    });
  }

  return cols;
}

export default function GranthIndex() {
  const pathname = usePathname();
  const hash = typeof window !== 'undefined' ? window.location.hash : '';

  const [granth, setGranth] = useState<GranthIndexType | null>(null);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());

  const toggleSection = useCallback((title: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  }, []);

  useEffect(() => {
    pageView(pathname);
    setTimeout(() => scrollToHash(hash), 800);

    const key = getGranthIndex(pathname);
    const g = granthIndices[key];
    if (g) {
      setGranth(g);
      // Expand first section by default
      if (g.sections.length > 0) {
        setExpandedSections(new Set([g.sections[0].title]));
      }
    }
  }, [])

  const isMobile = useIsMobile();

  if (!granth) return null;

  const columns = makeColumns(granth.source, isMobile);
  const rows = buildRows(granth.sections, granth.source, expandedSections, toggleSection);

  return (
    <div className="granth-index">
      <BreadCrumb
        links={[{ title: TEXTS.URIS.INDEX, url: ROUTES.BANI_INDEX }, { title: granth.name }]}
        separator={<Icon name="small-arrow-right" className="sui-icon--xs" />}
      />
      <DataTable
        columns={columns}
        rows={rows}
        stickyHeader
        onRowClick={(row) => {
          if (row.isSection && row.sectionTitle) {
            trackEvent(ACTIONS.INDEX_SECTION_TOGGLED, { index: 'granth', section: row.sectionTitle as string, state: 'close' });
            toggleSection(row.sectionTitle as string);
          }
        }}
      />
    </div>
  )
}
