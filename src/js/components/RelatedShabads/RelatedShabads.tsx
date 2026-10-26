import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import { Divider, PrimaryButton, ShabadCard } from '@khalisfoundation/sikhi-ui';
import Fetch from '../Fetch';
import { TEXTS } from '@/constants';
import { IStore } from '@/features/types';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { toShabadURL } from '@/util';

export interface IRelatedShabadData {
  ShabadID: number;
  AvgScore: number;
  Gurmukhi: string;
  GurmukhiUni: string;
  English: string;
  Punjabi: string;
  PunjabiUni: string;
  Spanish: string;
  PageNo: number;
  SourceID: string;
  Transliteration: string;
  WriterEnglish: string;
  RaagGurmukhi: string;
  RaagUnicode: string;
  RaagEnglish: string;
  SourceGurmukhi: string;
  SourceUnicode: string;
  SourceEnglish: string;
}

export interface IRelatedShabadsProps
  extends Pick<
    IStore,
    | 'translationLanguages'
    | 'larivaar'
    | 'larivaarAssist'
    | 'unicode'
    | 'fontFamily'
    | 'transliterationLanguages'
  > {
  forShabadID: number;
  count?: number;
}

const SHOW_MORE_STEP = 4;

// Preserved for later: maps an avgScore (0–100) to the rating bar
// modifier suffix. The rating bar UI is currently commented out;
// re-enable inside the card markup when we want match quality back.
// const getRatingClass = (avgScore: number): string => {
//   if (avgScore >= 70) return 'excellent';
//   if (avgScore >= 40) return 'good';
//   return 'poor';
// };
//
// const getShabadScoreForTitle = (avgScore: number) => {
//   const decimal = avgScore - parseInt(avgScore.toString(), 10);
//   return decimal >= 0.5
//     ? Math.ceil(avgScore).toString()
//     : Math.floor(avgScore).toString();
// };
//
// const SHABAD_MATCHING_SCORE_SCALE = 1.5;

const RelatedShabads: React.FC<IRelatedShabadsProps> = ({
  unicode,
  larivaar,
  larivaarAssist,
  fontFamily,
  forShabadID,
  count = 20,
}) => {
  const [visibleShabads, setVisibleShabads] = useState(SHOW_MORE_STEP);

  const handleShabadClick = useCallback(
    (shabadId: number) => () => {
      clickEvent({ action: ACTIONS.RELATED_SHABAD, label: String(shabadId) });
    },
    [],
  );

  const handleShowMore = useCallback(
    (totalShabads: number) => () => {
      setVisibleShabads((v) => Math.min(totalShabads, v + SHOW_MORE_STEP));
    },
    [],
  );

  return (
    <Fetch url={`${process.env.SYNC_API_URL}related/shabad/${forShabadID}`}>
      {({ data, loading, error }) => {
        if (loading || error || !Array.isArray(data?.rows)) {
          return null;
        }

        const shabads: IRelatedShabadData[] = data.rows.slice(0, count);
        const totalShabads = shabads.length;
        if (totalShabads === 0) {
          return null;
        }
        const sortedShabads = [...shabads].sort(
          (s1, s2) => s2.AvgScore - s1.AvgScore,
        );

        return (
          <div className="related-shabads">
            <Divider variant="fade" className="related-shabads-divider" />
            <h3 className="related-shabads__heading">
              {TEXTS.RELATED_SHABADS}
            </h3>
            <div className="related-shabads__list">
              {sortedShabads.map((s, idx) => {
                if (idx + 1 > visibleShabads) {
                  return null;
                }

                // Preserved for later: derive the rating bar fill from
                // AvgScore so we can re-introduce the match-quality
                // indicator. The card itself no longer renders the bar.
                // const shabadScores = Math.min(s.AvgScore * SHABAD_MATCHING_SCORE_SCALE, 100);
                // const shabadBarScale = shabadScores / 100;

                return (
                  <Link
                    key={s.ShabadID}
                    className="related-shabads__card"
                    href={toShabadURL({ shabad: { shabadId: s.ShabadID } })}
                    target="_blank"
                    rel="noreferrer"
                    data-shabad-id={s.ShabadID}
                    onClick={handleShabadClick(s.ShabadID)}
                  >
                    {/*
                      Match-quality rating bar — temporarily hidden but kept
                      for when we want the visual back. Re-enable along with
                      getRatingClass and the shabadScores / shabadBarScale
                      calculations above.

                    <div
                      title={`${getShabadScoreForTitle(shabadScores)}% matches`}
                      className="related-shabads__rating"
                    >
                      <div
                        style={{ transform: `scaleX(${shabadBarScale})` }}
                        className={`related-shabads__rating-meter related-shabads__rating-meter--${getRatingClass(shabadScores)}`}
                      />
                    </div>
                    */}
                    <ShabadCard
                      text={{ unicode: s.GurmukhiUni, gurmukhi: s.Gurmukhi }}
                      source={s.SourceEnglish}
                      ang={s.PageNo}
                      writer={s.WriterEnglish}
                      displayOptions={{
                        unicode,
                        larivaar,
                        larivaarAssist,
                        // BaaniLine defaults fontFamily to "inherit", which picks
                        // up the page's Baloo Paaji 2 — that font has no Gurmukhi
                        // glyphs, so unicode bani renders broken. Forward the
                        // reader's font choice so unicode_font (NotoSans) etc.
                        // apply here the same way they do in ShabadContent.
                        fontFamily,
                        // Library reads fontSize as em; assume the 16px root.
                        fontSize: 24 / 16,
                      }}
                    />
                  </Link>
                );
              })}
            </div>
            {visibleShabads < totalShabads && (
              <div className="related-shabads__show-more">
                <PrimaryButton
                  variant="default"
                  size="sm"
                  onClick={handleShowMore(totalShabads)}
                >
                  More Related Results
                </PrimaryButton>
              </div>
            )}
          </div>
        );
      }}
    </Fetch>
  );
};

export default RelatedShabads;
