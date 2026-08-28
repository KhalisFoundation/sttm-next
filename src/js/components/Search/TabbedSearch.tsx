import React from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useDispatch } from 'react-redux';
import { FatehTabs, FatehTabList, FatehTab, FatehTabPanel, Icon } from '@sikhi-ui/core';
import type { SearchBarProps } from '@sikhi-ui/core';
import { AskKhalisAI } from './AskKhalisAI';
import SearchForm from './SearchForm';
import SearchBarGroup from './SearchBarGroup';
import { setSearchTabIndex } from '@/features/search/searchSlice';
import { clickEvent, trackEvent, ACTIONS } from '@/util/analytics';

interface TabbedSearchProps {
  /** Pre-fill the search query */
  defaultQuery?: string;
  /** Pre-fill the AI query (separate from search query) */
  defaultAIQuery?: string;
  /** Pre-fill search type */
  defaultType?: number;
  /** Pre-fill source */
  defaultSource?: string;
  /** Pre-fill writer */
  defaultWriter?: string;
  /** Pre-fill raag */
  defaultRaag?: string;
  /** Pre-fill autoDetectGurmukhi */
  defaultAutoDetectGurmukhi?: boolean;
  /** Force a specific tab (0 = search, 1 = AI) */
  forceTab?: number;
  /** Show filters expanded (no toggle button) */
  showFilters?: boolean;
  /** Render no filter UI at all — no toggle, no filter row. Use on
   *  chrome surfaces where filters would be noise. */
  hideFilters?: boolean;
  /** Show full results link in autocomplete */
  isShowFullResults?: boolean;
  /** Box variant for the SearchBar wrapper. `"default"` strips the
   *  gradient/border for chrome surfaces; omit to keep the library's
   *  gradient default. */
  wrapperVariant?: SearchBarProps['wrapperVariant'];
  /** Layout variant for the underlying SearchBar (e.g. "inline"). */
  variant?: SearchBarProps['variant'];
  /** CSS class name */
  className?: string;
  /** Submit on filter change */
  submitOnChangeOf?: Array<'type' | 'source' | 'query' | 'writer' | 'raag'>;
  /** Router history for navigation */
  history?: { push: (path: string) => void };
  /** Custom render for the search tab content */
  renderSearchTab?: (searchFormProps: any) => React.ReactNode;
  /** Compact mode — hides tabs, shows only search bar */
  compact?: boolean;
}

const TabbedSearch: React.FC<TabbedSearchProps> = ({
  defaultQuery = '',
  defaultAIQuery = '',
  defaultType,
  defaultSource,
  defaultWriter,
  defaultRaag,
  defaultAutoDetectGurmukhi,
  forceTab,
  showFilters = false,
  hideFilters,
  isShowFullResults = false,
  wrapperVariant,
  variant,
  className,
  submitOnChangeOf,
  history,
  renderSearchTab,
  compact = false,
}) => {
  const dispatch = useDispatch();
  const searchTabIndex = useAppSelector((state) => state.search?.searchTabIndex ?? 0);
  const activeTab = forceTab ?? searchTabIndex;

  const searchBar = (
    <SearchForm
      key={`${defaultQuery}-${defaultType}-${defaultSource}-${defaultWriter}-${defaultRaag}`}
      defaultQuery={defaultQuery}
      defaultType={defaultType}
      defaultSource={defaultSource}
      defaultWriter={defaultWriter}
      defaultRaag={defaultRaag}
      defaultAutoDetectGurmukhi={defaultAutoDetectGurmukhi}
      submitOnChangeOf={submitOnChangeOf}
      onSubmit={() => { }}
    >
      {(searchFormProps: any) =>
        renderSearchTab ? (
          renderSearchTab(searchFormProps)
        ) : (
          <SearchBarGroup
            {...searchFormProps}
            history={history}
            className="search-bar-with-voice"
            wrapperVariant={wrapperVariant}
            variant={variant}
            enableFilters={!showFilters}
            hideFilters={hideFilters}
            isShowFullResults={isShowFullResults}
          />
        )
      }
    </SearchForm>
  );

  if (compact) {
    return <div className={className}>{searchBar}</div>;
  }

  return (
    <FatehTabs
      className={className || 'search-bar-container'}
      index={activeTab}
      onChange={(i: number) => {
        trackEvent(ACTIONS.HOME_TAB_SELECTED, { tab: i === 1 ? 'ask' : 'search' });
        if (i === 1) trackEvent(ACTIONS.ASK_TAB_SELECTED, { from_tab: searchTabIndex });
        dispatch(setSearchTabIndex(i));
      }}
    >
      <div className="search-tab-header">
        <FatehTabList>
          <FatehTab>Search Gurbani</FatehTab>
          <FatehTab>Ask Khalis AI</FatehTab>
        </FatehTabList>
        <a
          href="https://support.khalisfoundation.org/support/solutions"
          target="_blank"
          rel="noopener noreferrer"
          className="search-help-link"
          aria-label="Help & Support"
          onClick={() => clickEvent({ action: ACTIONS.TOP_NAV_CLICKED, label: 'help_support' })}
        >
          <Icon name="question-circle" className="sui-icon--base" />
        </a>
      </div>

      <FatehTabPanel>{searchBar}</FatehTabPanel>

      <FatehTabPanel>
        <AskKhalisAI
          className="search-bar-with-voice"
          wrapperVariant={wrapperVariant}
          defaultQuery={defaultAIQuery}
          defaultSource={defaultSource}
          defaultWriter={defaultWriter}
          defaultRaag={defaultRaag}
        />
      </FatehTabPanel>
    </FatehTabs>
  );
};

export default TabbedSearch;
