import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShabadCard, Icon, PrimaryButton } from '@sikhi-ui/core';
import {
  DEFAULT_FONT_SIZE,
  DEFAULT_TRANSLATION_FONT_SIZE,
  DEFAULT_TRANSLITERATION_FONT_SIZE,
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
import { getQueryParams, toAngURL, trackFlowStep } from '@/util';
import { useSelector } from 'react-redux';
import { IUser } from '@/types/user';
import { ROUTES } from '@/routes';

interface IShabadResultProps {
  shabad: any;
  q: string;
  type: number;
  source: string;
  autoDetectGurmukhi?: boolean;
  /** 1-based rank in the results list (search funnel). */
  position?: number;
}

const SearchResult: React.FC<IShabadResultProps> = ({
  shabad,
  q,
  type,
  source,
  autoDetectGurmukhi,
  position,
}) => {
  const transliterationLanguages = useSelector((state: any) => state.transliterationLanguages) || [];
  const translationLanguages = useSelector((state: any) => state.translationLanguages) || [];
  const larivaarAssist = useSelector((state: any) => state.larivaarAssist);
  const larivaar = useSelector((state: any) => state.larivaar);
  const unicode = useSelector((state: any) => state.unicode);
  const fontFamily = useSelector((state: any) => state.fontFamily);
  const lineHeight = useSelector((state: any) => state.lineHeight);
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

  // Search funnel step 3. Only on the search results page — this card is reused
  // on the Favourites page, which isn't part of the search flow.
  const handleResultClick = () => {
    if (pathname !== ROUTES.SEARCH) return;
    trackFlowStep('search', 3, 'search_result_clicked', {
      position,
      shabad_id: formattedShabad?.shabadId,
      search_type: type,
    });
  };

  const cardTransliterations = transliterationLanguages
    .map((lang: string) => {
      try {
        const text = transliterationMap[lang]?.(shabad);
        return text ? { language: lang, text } : null;
      } catch { return null; }
    })
    .filter(Boolean);

  const cardTranslations = translationLanguages
    .map((lang: string) => {
      try {
        const result = translationMap[lang]?.(shabad);
        if (!result) return null;
        if (lang === 'punjabi') {
          return { language: lang, text: { unicode: result.unicode, gurmukhi: result.gurmukhi } };
        }
        return { language: lang, text: String(result) };
      } catch { return null; }
    })
    .filter(Boolean);

  return (
    <li className="search-result">
      <Link
        href={toShabadURL({ shabad, q, type, source, autoDetectGurmukhi })}
        className="search-result__link"
        onClick={handleResultClick}
      >
        <ShabadCard
          text={{ unicode: getUnicodeVerse(shabad), gurmukhi: getGurmukhiVerse(shabad) }}
          transliterations={cardTransliterations}
          translations={cardTranslations}
          source={_source || ''}
          ang={shabadPageNo || ''}
          writer={writerName}
          sourceLink={{ as: Link, href: filterBySource() }}
          angLink={{ as: Link, href: toAngURL({ ang: shabadPageNo, source: sourceId }) }}
          writerLink={{ as: Link, href: filterByWriter() }}
          displayOptions={{
            unicode,
            larivaar,
            larivaarAssist,
            // Library reads these as em multipliers. Fixed to the defaults so
            // result cards aren't affected by the reading-view font settings.
            fontSize: DEFAULT_FONT_SIZE / 16,
            fontFamily,
            lineHeight,
            translationFontSize: DEFAULT_TRANSLATION_FONT_SIZE / 16,
            transliterationFontSize: DEFAULT_TRANSLITERATION_FONT_SIZE / 16,
            visraam: shabad.visraam,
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
