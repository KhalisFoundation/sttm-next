import React from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { ShabadCard } from '@khalisfoundation/sikhi-ui';
import { useShabadContext } from '@/hooks';
import { clickEvent, ACTIONS } from '@/util/analytics';
import {
  DEFAULT_TRANSLITERATION_FONT_SIZE,
  CARD_GURBANI_FONT,
  AI_RELATED_GURBANI_FONT_SIZE,
  AI_RELATED_TRANSLATION_FONT_SIZE,
} from '@/constants';
import { useAIShabadDetail, useProfSahibSinghTranslation } from './use-ai-shabad';

/**
 * A related shabad rendered as a compact card — the same <ShabadCard> the
 * search results use — showing the verse the search matched, its source, Ang
 * and writer, with Prof Sahib Singh's full English translation (the shabad
 * API's default translation stands in until, or unless, that one resolves).
 * Clicking re-grounds this turn's answer in it (rather than navigating away):
 * the answer regenerates and the reading pane follows the new selected shabad.
 */
export const AIShabadCard: React.FC<{
  shabadId: string;
  turnLocalId: string;
  preferVerseId?: string;
  /** In place of re-grounding the turn in this shabad (a /find result opens it instead). */
  onOpen?: () => void;
  /** Shown under the card, only once the card itself has loaded. */
  footer?: React.ReactNode;
}> = ({ shabadId, turnLocalId, preferVerseId, onOpen, footer }) => {
  const { regenerateForShabad } = useShabadContext();
  const larivaar = useAppSelector((state) => state.larivaar);
  const larivaarAssist = useAppSelector((state) => state.larivaarAssist);
  const lineHeight = useAppSelector((state) => state.lineHeight);
  // Show the verse the AI actually matched, not the shabad's first line
  // (preferVerseId comes from the turn's relatedVerseIds).
  const verse = useAIShabadDetail(shabadId, preferVerseId ?? null);
  const profSahibSingh = useProfSahibSinghTranslation(verse?.verseId || null);
  if (!verse) return null;
  return (
    <>
      <ShabadCard
        text={{ unicode: verse.verse?.unicode || '', gurmukhi: verse.verse?.gurmukhi || '' }}
        translations={[{
          language: 'english',
          text: profSahibSingh || verse.translation?.en?.bdb || '',
        }]}
        source={verse.source?.english || ''}
        ang={verse.pageNo || ''}
        writer={verse.writer?.english || ''}
        onClick={() => {
          if (onOpen) {
            onOpen();
            return;
          }
          clickEvent({ action: ACTIONS.SIDE_PANEL_AI_RESULT_CLICKED, label: `shabad:${shabadId}` });
          regenerateForShabad(turnLocalId, shabadId);
        }}
        style={{ cursor: 'pointer' }}
        displayOptions={{
          // Force Unicode text — cards render in Baloo Paaji (a Unicode font),
          // which can't display the ASCII-mapped non-Unicode gurmukhi.
          unicode: true,
          larivaar,
          larivaarAssist,
          // Compact sizes — smaller than the full-size result cards, and
          // independent of the reading-view font settings.
          fontSize: AI_RELATED_GURBANI_FONT_SIZE / 16,
          // Fixed Baloo Paaji (Unicode) font — independent of the setting.
          fontFamily: CARD_GURBANI_FONT,
          lineHeight,
          translationFontSize: AI_RELATED_TRANSLATION_FONT_SIZE / 16,
          transliterationFontSize: DEFAULT_TRANSLITERATION_FONT_SIZE / 16,
        }}
      />
      {footer}
    </>
  );
};
