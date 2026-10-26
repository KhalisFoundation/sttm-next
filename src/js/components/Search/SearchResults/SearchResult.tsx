import type { GurbaniVerse } from '@/types/shabad';
import React from 'react';
import { useAppSelector } from '@/features/store/hooks';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShabadCard, Icon, PrimaryButton, type VisraamMap } from '@khalisfoundation/sikhi-ui';
import {
  DEFAULT_FONT_SIZE,
  DEFAULT_TRANSLATION_FONT_SIZE,
  DEFAULT_TRANSLITERATION_FONT_SIZE,
  CARD_GURBANI_FONT,
} from '@/constants';
import { useMultiView, useFavourite, useGetUser } from '@/hooks';
import {
  toShabadURL,
  multiviewFormattedShabad,
} from '../../../util';

import {
  getAng,
  getSource,
  getSourceId,
  getUnicodeVerse,
  getGurmukhiVerse,
  translationMap,
  transliterationMap,
  getWriter,
  getWriterId,
} from '@/util/api/shabad';
import { getQueryParams, toAngURL } from '@/util';
import { IUser } from '@/types/user';
import { ROUTES } from '@/routes';

interface IShabadResultProps {
  shabad: GurbaniVerse;
  q: string;
  type: number;
  source: string;
  autoDetectGurmukhi?: boolean;
}

const SearchResult: React.FC<IShabadResultProps> = ({
  shabad,
  q,
  type,
  source,
  autoDetectGurmukhi,
}) => {
  const transliterationLanguages = useAppSelector((state) => state.transliterationLanguages) || [];
  const translationLanguages = useAppSelector((state) => state.translationLanguages) || [];
  const larivaarAssist = useAppSelector((state) => state.larivaarAssist);
  const larivaar = useAppSelector((state) => state.larivaar);
  const lineHeight = useAppSelector((state) => state.lineHeight);
  // Font sizes are intentionally fixed for result cards — the reading-view
  // Shabad Settings sizes should not scale search results.

  const { user } = useGetUser<IUser>();
  const pathname = usePathname();
  const isFavShabadPage = pathname === ROUTES.FAVOURITES;

  const _source = getSource(shabad);
  const sourceId = getSourceId(shabad);
  const writerId = getWriterId(shabad);
  const shabadPageNo = getAng(shabad) === null ? '' : getAng(shabad);
  const writerName = getWriter(shabad)?.['english'] || '';

  const searchQuery = typeof window !== 'undefined' ? window.location.search : '';
  const filterBySource = () => {
    const { source: currentSource } = getQueryParams(searchQuery);
    return pathname + searchQuery.replace(`source=${currentSource}`, `source=${sourceId}`);
  };
  const filterByWriter = () => {
    const { writer: currentWriter } = getQueryParams(searchQuery);
    return pathname + searchQuery.replace(`writer=${currentWriter}`, `writer=${writerId}`);
  };

  const formattedShabad = multiviewFormattedShabad(shabad);
  const { removeFavourite: remove } = useFavourite();

  const {
    addShabadToMultiView,
    removeShabadFromMultiView,
    isShabadInMultiView,
  } = useMultiView();
  const isInMultiView = formattedShabad ? isShabadInMultiView(formattedShabad.verseId) : false;

  const handleRemoveClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (formattedShabad) remove.mutate(formattedShabad.shabadId);
  };

  const cardTransliterations = transliterationLanguages
    .map((lang: string) => {
      try {
        const text = transliterationMap[lang]?.(shabad);
        return text ? { language: lang, text: text as string } : null;
      } catch { return null; }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const cardTranslations = translationLanguages
    .map((lang: string) => {
      try {
        const result = translationMap[lang]?.(shabad);
        if (!result) return null;
        if (lang === 'punjabi' && typeof result !== 'string') {
          return { language: lang, text: { unicode: result.unicode, gurmukhi: result.gurmukhi } };
        }
        return { language: lang, text: String(result) };
      } catch { return null; }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <li className="search-result">
      <Link
        href={toShabadURL({ shabad, q, type, source, autoDetectGurmukhi })}
        className="search-result__link"
      >
        <ShabadCard
          text={{ unicode: getUnicodeVerse(shabad), gurmukhi: getGurmukhiVerse(shabad) }}
          transliterations={cardTransliterations}
          translations={cardTranslations}
          source={_source || ''}
          ang={shabadPageNo || ''}
          writer={writerName}
          sourceLink={{ as: Link, href: filterBySource() }}
          angLink={{ as: Link, href: toAngURL({ ang: Number(shabadPageNo) || 0, source: sourceId }) }}
          writerLink={{ as: Link, href: filterByWriter() }}
          displayOptions={{
            // Force Unicode text: these cards render in Baloo Paaji (a Unicode
            // font), which can't display the ASCII-mapped non-Unicode gurmukhi.
            unicode: true,
            larivaar,
            larivaarAssist,
            // Library reads these as em multipliers. Fixed to the defaults so
            // result cards aren't affected by the reading-view font settings.
            fontSize: DEFAULT_FONT_SIZE / 16,
            // Fixed Baloo Paaji (Unicode) font — independent of the setting.
            fontFamily: CARD_GURBANI_FONT,
            lineHeight,
            translationFontSize: DEFAULT_TRANSLATION_FONT_SIZE / 16,
            transliterationFontSize: DEFAULT_TRANSLITERATION_FONT_SIZE / 16,
            visraam: shabad.visraam as VisraamMap,
            isVisraam: true,
          }}
          actions={
            <>
              {user && isFavShabadPage && (
                <PrimaryButton
                  variant="plain"
                  mode="icon"
                  size="xs"
                  aria-label="Remove favourite"
                  onClick={(e: React.MouseEvent) => { e.preventDefault(); handleRemoveClick(e); }}
                >
                  <Icon name="star-solid" className="sui-icon--base" />
                </PrimaryButton>
              )}
              <PrimaryButton
                variant="plain"
                mode="icon"
                size="xs"
                aria-label={isInMultiView ? 'Remove from multiview' : 'Add to multiview'}
                title={isInMultiView ? 'Remove from multiview' : 'Add to multiview'}
                onClick={(e: React.MouseEvent) => {
                  e.preventDefault();
                  if (!formattedShabad) return;
                  if (isInMultiView) {
                    removeShabadFromMultiView(formattedShabad.verseId);
                  } else {
                    addShabadToMultiView(formattedShabad);
                  }
                }}
              >
                <Icon name={isInMultiView ? 'x-circle-solid' : 'plus-circle'} className="sui-icon--base" />
              </PrimaryButton>
            </>
          }
        />
      </Link>
    </li>
  );
};

export default React.memo(SearchResult);
