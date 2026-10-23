import React from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useSearchParams, usePathname } from 'next/navigation';
import Meta from '@/components/Meta';
import { useShabadContext } from '@/hooks';
import { SEARCH_TYPES, SG_MULTIPLE_VERSION_BAANIS } from '@/constants';
import { useSundarGutka } from '@/pages/SundarGutka/use-sundar-gutka';
import { baaniNameToIdMapper } from '@/pages/SundarGutka/utils';

const ShabadMeta = () => {
  const { shabadData, isRephrasedTranslationLoading } = useShabadContext();
  const fullScreenMode = useAppSelector((state) => state.fullScreenMode);
  const unicode = useAppSelector((state) => state.unicode);
  const translationLanguages = useAppSelector((state) => state.translationLanguages);
  const transliterationLanguages = useAppSelector((state) => state.transliterationLanguages);
  const pathname = usePathname();
  const { baanies } = useSundarGutka();

  const searchParams = useSearchParams();
  const urlType = searchParams?.get('type') || '';
  const isFromAskQuestion = parseInt(urlType, 10) === SEARCH_TYPES.ASK_A_QUESTION;

  // Multi View renders its own per-shabad meta (ListOfShabads); this
  // single-shabad layout header would otherwise stack a stale header on the
  // first shabad (#153).
  if (!shabadData || shabadData.isMultiView || fullScreenMode) return null;
  // In ask mode the header waits only while nothing is showing yet; a shabad
  // on screen gets its header whether or not the answer has arrived.
  if (isFromAskQuestion && isRephrasedTranslationLoading) return null;

  const { type, info, nav, isMultiPage } = shabadData;

  // Sundar Gutka banis carry no shabad source/raag/ang, so derive the bani name
  // from the route (pure derivation — no state/effects, so no update loop) and
  // show it as the meta title instead of the empty source line.
  const sgSlug = pathname?.startsWith('/sundar-gutka/') ? pathname.split('/')[2] : '';
  const sgBaaniId = sgSlug && baanies ? baaniNameToIdMapper(baanies, sgSlug) : undefined;
  const sgBaani = baanies?.find((b) => String(b.ID) === String(sgBaaniId));
  const baniTitle = sgBaani ? sgBaani.gurmukhiUni : null;

  // Some Sundar Gutka banis ship in multiple lengths (Short → Extra Long).
  // Only those get the length dropdown next to the bani header.
  const hasMultipleBaaniLengths = sgBaani
    ? SG_MULTIPLE_VERSION_BAANIS.some((id) => String(id) === String(sgBaani.ID))
    : false;

  return (
    <Meta
      isArrowsHidden={isMultiPage || type === 'shabad'}
      isUnicode={unicode}
      info={info}
      nav={nav}
      type={type}
      baniTitle={baniTitle}
      showBaaniLengthSelector={hasMultipleBaaniLengths}
      translationLanguages={translationLanguages}
      transliterationLanguages={transliterationLanguages}
    />
  );
};

export default ShabadMeta;
