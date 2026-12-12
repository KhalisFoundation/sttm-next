import type { GurbaniVerse } from '@/types/shabad';
import React, { useCallback } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  isTermAnnotationsLoading,
  TermAnnotationsProgress,
} from '@/components/TermAnnotations/TermAnnotationsProgress';
import type { AnnotationPhase } from '@/util/annotate-api';

import {
  toAngURL,
  toNavURL,
  toSourceURL,
  getSourceId,
  getWriter,
  clickEvent,
  ACTIONS,
} from '@/util';
import { useIsMobile } from '@khalisfoundation/sikhi-ui';
import { useShabadAudio } from '@/hooks';
import { ShabadActions } from '@/components/ShabadSettings';
import MetaAudioPlayer from './MetaAudioPlayer';
import HukamnamaMeta from './HukamnamaMeta';
import BaaniLengthSelect from './BaaniLengthSelect';

type ShabadContentType = 'shabad' | 'ang' | 'hukamnama' | 'sync';

interface NavInfo {
  current?: number | string;
  previous?: number | string;
  next?: number | string;
}

interface MetaProps {
  type: ShabadContentType;
  info: GurbaniVerse;
  translationLanguages: string[];
  transliterationLanguages: string[];
  isUnicode: boolean;
  nav?: NavInfo;
  isArrowsHidden?: boolean;
  /** Bani name (Gurmukhi) shown as the meta title for banis with no shabad source/audio. */
  baniTitle?: string | null;
  /**
   * Show the Sundar Gutka baani-length dropdown to the right of the bani
   * header. Only set for banis that have more than one length available.
   */
  showBaaniLengthSelector?: boolean;
  /** How far the phrase underlines have got; a loading indicator shows at the right while they load. */
  termAnnotationsPhase?: AnnotationPhase | null;
}

const Meta: React.FC<MetaProps> = ({
  type,
  info,
  nav = {},
  baniTitle,
  showBaaniLengthSelector = false,
  termAnnotationsPhase = null,
}) => {
  const router = useRouter();
  const isMobile = useIsMobile();
  const showShabadAudioPlayer = useAppSelector((state) => state.showShabadAudioPlayer);
  const { isShabadPlayable, shabadURL } = useShabadAudio(type, info);

  const wrapperRef = React.useRef<HTMLDivElement>(null);

  const isHukamnama = type === 'hukamnama';

  // Two-row text for the audio player (replaces the old .meta-info line):
  // row 1 — source / raag / ang with hyperlinks; row 2 — the author link.
  const sourceId = getSourceId(info);
  const writer = getWriter(info);
  const angLabel = sourceId === 'G' || sourceId === 'D' ? 'Ang' : 'Pannaa';

  const hasWriter = writer && writer['english'] && writer['english'] !== 'null';

  // For banis with no shabad source/raag/ang (e.g. Sundar Gutka), show the bani
  // name instead of the (empty) source line.
  const audioTitle = baniTitle ? (
    <span className="meta-audio__bani-title">{baniTitle}</span>
  ) : (
    // Row 1 — slash-separated Source / Raag / Ang (source links to its index,
    // ang to that ang; absent segments and their separator are skipped).
    // Row 2 — the author.
    <>
      <Link href={toSourceURL(sourceId)}>
        {info.source?.english}
      </Link>
      {info.source?.pageNo != null && (
        <>
          {' / '}
          <Link href={toAngURL({ ang: info.source?.pageNo ?? 1, source: sourceId })}>
            {angLabel}{': '}{info.source?.pageNo}
          </Link>
        </>
      )}
    </>
  );

  const audioAuthor = hasWriter ? writer['english'] : undefined;

  const goToParticularHukamnama = useCallback((dateStr: string) => {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return;
    clickEvent({ action: ACTIONS.HUKAMNAMA_DATE_CHANGED, label: dateStr });
    const hukamnamaDate = `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
    const link = toNavURL({ type, info });
    router.push(link + hukamnamaDate);
  }, [type, info, router]);

  const todayDate = new Date(new Date().toDateString());

  // Right-of-header actions: the Sundar Gutka baani-length dropdown (only for
  // multi-length banis) and, on mobile, the shabad actions menu.
  const baaniLengthSelect =
    baniTitle && showBaaniLengthSelector ? (
      <BaaniLengthSelect className="meta-audio__baani-length" />
    ) : null;
  const mobileActions = isMobile ? (
    <ShabadActions mode="menu" className="metadata__actions-menu" />
  ) : null;
  const annotationsProgress = isTermAnnotationsLoading(termAnnotationsPhase) ? (
    <TermAnnotationsProgress phase={termAnnotationsPhase} />
  ) : null;
  const metaActions =
    baaniLengthSelect || mobileActions || annotationsProgress ? (
      <>
        {annotationsProgress}
        {baaniLengthSelect}
        {mobileActions}
      </>
    ) : undefined;

  return (
    <div
      ref={wrapperRef}
      id="metadata"
      className={[`metadata-${type}`, baniTitle ? 'metadata--sundar-gutka' : '']
        .filter(Boolean)
        .join(' ')}
    >
      {isHukamnama && (
        <div className="meta">
          <HukamnamaMeta
            currentDate={nav.current}
            shabadId={info.shabadId ?? ''}
            todayDate={todayDate}
            onDateChange={goToParticularHukamnama}
          />
        </div>
      )}

      <MetaAudioPlayer
        src={shabadURL}
        title={audioTitle}
        author={audioAuthor}
        showPlayer={isShabadPlayable && showShabadAudioPlayer}
        actions={metaActions}
      />
    </div>
  );
};

export default Meta;
