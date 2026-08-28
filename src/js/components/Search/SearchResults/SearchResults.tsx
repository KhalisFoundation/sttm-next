import React from 'react';
import cx from 'classnames';

import SearchResult from './SearchResult';
import { SEARCH_TYPES } from '@/constants';
import { getVerseId } from '@/util/api/shabad';

interface SearchResultsProps {
  shabads: any[];
  q: string;
  type: number;
  source: string;
  writer?: string;
  raag?: string;
  autoDetectGurmukhi?: boolean;
  /** Correlation id for the search that produced these results (not in URL). */
  flowId?: string;
}

const SearchResults: React.FC<SearchResultsProps> = React.memo(({ shabads, type, ...props }) => {
  const searchResultsClassName = cx({
    'search-results-display': true,
    'english-translation-search': type === SEARCH_TYPES.ENGLISH_WORD,
    'main-letter-search': type === SEARCH_TYPES.MAIN_LETTERS,
  });
  const askGurbaniBotSearchType = type === SEARCH_TYPES['ASK_A_QUESTION'];
  const omniSearchType = type === SEARCH_TYPES.AUTO_DETECT;

  const warning = (omniSearchType || askGurbaniBotSearchType) && (
    <div className="warning-box">
      <h4>This is an experimental feature.</h4>
      <p>
        Please{' '}
        <a
          href="https://support.khalisfoundation.org/support/tickets/new"
          target="blank"
        >
          <u>get in touch</u>
        </a>{' '}
        with us if you have any concerns or feedback.
      </p>
    </div>
  );

  return (
    <>
      {warning}
      <ul className={searchResultsClassName}>
        {shabads.map((shabad: any, index: number) => (
          <SearchResult
            key={getVerseId(shabad)}
            type={type}
            shabad={shabad}
            verseId={getVerseId(shabad)}
            position={index + 1}
            {...props}
          />
        ))}
      </ul>
    </>
  );
});

SearchResults.displayName = 'SearchResults';

export default SearchResults;
