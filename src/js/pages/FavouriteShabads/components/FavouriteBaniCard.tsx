import React from 'react';
import { useAppSelector } from '@/features/store/hooks';
import Link from 'next/link';
import { ShabadCard, Icon, PrimaryButton } from '@khalisfoundation/sikhi-ui';

import { useMultiView } from '@/hooks';
import {
  DEFAULT_FONT_SIZE,
  DEFAULT_TRANSLATION_FONT_SIZE,
  DEFAULT_TRANSLITERATION_FONT_SIZE,
} from '@/constants';
import { ROUTES } from '@/routes';

export interface FavouriteBani {
  baniId: number;
  // Bani name, both encodings, from the bani's `baniInfo`.
  gurmukhi: string;
  unicode: string;
  english: string;
}

interface Props {
  bani: FavouriteBani;
  onRemove: (baniId: number) => void;
}

// Renders a favourited bani (Sundar Gutka etc.) with the exact same ShabadCard
// used for favourite shabads — the bani name is the main line, linking to the
// bani reader, with a star action to remove it. A whole bani has no single
// ang/writer/source, so those meta fields are intentionally omitted.
const FavouriteBaniCard: React.FC<Props> = ({ bani, onRemove }) => {
  const larivaarAssist = useAppSelector((state) => state.larivaarAssist);
  const larivaar = useAppSelector((state) => state.larivaar);
  const unicode = useAppSelector((state) => state.unicode);
  const fontFamily = useAppSelector((state) => state.fontFamily);
  const lineHeight = useAppSelector((state) => state.lineHeight);

  const { addBaniToMultiView, removeBaniFromMultiView, isBaniInMultiView } = useMultiView();
  const isInMultiView = isBaniInMultiView(bani.baniId);

  const baniUrl = `${ROUTES.SUNDAR_GUTKA}/${bani.baniId}`;
  const handleMultiView = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isInMultiView) {
      removeBaniFromMultiView(bani.baniId);
    } else {
      addBaniToMultiView({ baaniId: bani.baniId, title: bani.unicode || bani.english, url: baniUrl });
    }
  };

  return (
    <li className="search-result">
      <Link href={baniUrl} className="search-result__link">
        <ShabadCard
          text={{ unicode: bani.unicode, gurmukhi: bani.gurmukhi }}
          translations={bani.english ? [{ language: 'english', text: bani.english }] : []}
          displayOptions={{
            unicode,
            larivaar,
            larivaarAssist,
            fontSize: DEFAULT_FONT_SIZE / 16,
            fontFamily: fontFamily ?? undefined,
            lineHeight,
            translationFontSize: DEFAULT_TRANSLATION_FONT_SIZE / 16,
            transliterationFontSize: DEFAULT_TRANSLITERATION_FONT_SIZE / 16,
          }}
          actions={
            <>
              <PrimaryButton
                variant="plain"
                mode="icon"
                size="xs"
                aria-label="Remove favourite"
                onClick={(e: React.MouseEvent) => {
                  e.preventDefault();
                  onRemove(bani.baniId);
                }}
              >
                <Icon name="star-solid" className="sui-icon--base" />
              </PrimaryButton>
              <PrimaryButton
                variant="plain"
                mode="icon"
                size="xs"
                aria-label={isInMultiView ? 'Remove from multiview' : 'Add to multiview'}
                title={isInMultiView ? 'Remove from multiview' : 'Add to multiview'}
                onClick={handleMultiView}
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

export default React.memo(FavouriteBaniCard);
