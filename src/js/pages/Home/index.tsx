import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAppSelector } from '@/features/store/hooks';
import { useSelector, useDispatch } from 'react-redux';

import SearchForm, { type SearchFormRenderProps } from '@/components/Search/SearchForm';
import SearchBarGroup from '@/components/Search/SearchBarGroup';
import { Shortcuts } from './Shortcuts';
import { NewDesignBanner } from './NewDesignBanner';
import { DonationAppeal } from './DonationAppeal';
import { HomepageBackgroundEffect } from '@/components/HomepageBackgroundFab';
import type { HomepageBackgroundState } from '@/features/homepageBackground/homepageBackgroundSlice';
import { SEARCH_TYPES } from '../../constants';
import { toSearchURL } from '../../util';
import { pageView, clickEvent, ACTIONS } from '../../util/analytics';
import { setSearchTabIndex } from '@/features/search/searchSlice';
import { FatehTabs, FatehTabList, FatehTab, FatehTabPanel, DoodleLogo, Icon } from '@khalisfoundation/sikhi-ui';
import { AskKhalisAI } from '@/components/Search/AskKhalisAI';
import { useSyncShortcuts } from '@/hooks/use-sync-shortcuts';
import { KHALIS_AI_DISCLAIMER } from '@/constants/khalis-ai';

interface DoodleData {
  // Daily artwork hosted on S3. Width/Height are intrinsic dimensions
  // and let the browser reserve the right layout-shift-free space.
  Image?: string;
  ImageSquare?: string;
  Width?: number;
  Height?: number;
  Description?: string;
  Link?: string;
  // Artist credit (text + optional URL).
  SourceLink: string;
  SourceText: string;
}

interface HomeProps {
  isHome?: boolean;
  history?: { push: (path: string) => void };
}

const Home: React.FC<HomeProps> = ({ history }) => {
  const dispatch = useDispatch();
  const searchTabIndex = useAppSelector((state) => state.search?.searchTabIndex ?? 0);
  const mode = useSearchParams().get('mode');
  const router = useRouter();

  // Which tab shows is throwaway UI state, never a saved preference: nothing
  // writes it to storage (see the store's transform). So on every homepage load
  // we derive it from the URL — `?mode=khalis-ai` deep-links to Ask Khalis AI,
  // and a bare homepage (or any other mode) resets to Search Gurbani, ignoring
  // whatever the tab was left on earlier in the session.
  useEffect(() => {
    dispatch(setSearchTabIndex(mode === 'khalis-ai' ? 1 : 0));
  }, [dispatch, mode]);
  // When a homepage background image is active, frost the search bars
  // so they read against the photo. Otherwise let the library's
  // default gradient wrapper apply.
  const isHomeBgActive = useSelector(
    (state: { homepageBackground?: HomepageBackgroundState }) => {
      const bg = state.homepageBackground;
      return !!bg && bg.type !== 'default' && !!bg.value;
    },
  );
  const searchWrapperVariant = isHomeBgActive ? 'frost' : undefined;
  useSyncShortcuts();

  const [showDoodle, setShowDoodle] = useState(false);
  const [doodleData, setDoodleData] = useState<DoodleData | null>(null);

  const fetchDoodle = useCallback(() => {
    fetch(`${process.env.DOODLE_URL}`)
      .then((r) => r.json())
      .then(
        (data) => {
          if (data.rows.length) {
            setShowDoodle(true);
            setDoodleData(data.rows[0]);
          }
        },
        (error) => {
          console.log(error);
          setShowDoodle(false);
          setDoodleData(null);
        }
      );
  }, []);

  useEffect(() => {
    pageView('/');
    fetchDoodle();
  }, [fetchDoodle]);

  const onSubmit = ({ handleSubmit, autoDetectGurmukhi, ...data }: Pick<
    SearchFormRenderProps,
    'handleSubmit' | 'autoDetectGurmukhi' | 'query' | 'type' | 'source' | 'writer' | 'raag'
  >) => (e: React.FormEvent) => {
    e.preventDefault();

    if (!data.query || !data.query.trim()) return;

    handleSubmit();

    const isNotAngSearch = SEARCH_TYPES[data.type] !== SEARCH_TYPES.ANG;
    if (isNotAngSearch) {
      data.query = data.query.trim();
    }
    const searchParams = { ...data, autoDetectGurmukhi };
    if (data.type === SEARCH_TYPES.AUTO_DETECT && autoDetectGurmukhi) {
      searchParams.autoDetectGurmukhi = true;
    }

    history?.push(toSearchURL(searchParams));
  };

  return (
    <SearchForm>
      {({
        query,
        type,
        source,
        writer,
        writers,
        raag,
        raags,
        action,
        placeholder,
        isShowKeyboard,
        setQueryAs,
        handleSearchSourceChange,
        handleSubmit,
        handleSearchTypeChange,
        handleSearchWriterChange,
        handleSearchRaagChange,
        handleReset,
        autoDetectGurmukhi,
        handleAutoDetectGurmukhiToggle,
      }: SearchFormRenderProps) => (
        <>
          <div
            className={
              showDoodle ? 'search-page doodle-logo-page' : 'search-page'
            }
          >
            <form
              className="search-form"
              action={action}
              onSubmit={onSubmit({
                handleSubmit,
                query,
                type,
                source,
                writer,
                raag,
                autoDetectGurmukhi,
              })}
            >

              {showDoodle && doodleData?.Image ? (
                // Day's hero — the doodle artwork replaces the
                // static SikhiToTheMax wordmark when an entry is
                // active for today. Wrapped in <a> only when the
                // doodle ships a click-through Link.
                doodleData.Link ? (
                  <a
                    href={doodleData.Link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="doodle-hero"
                  >
                    <img
                      src={doodleData.Image}
                      alt={doodleData.Description || "Today's doodle"}
                      width={doodleData.Width}
                      height={doodleData.Height}
                      className="doodle-hero__img"
                    />
                  </a>
                ) : (
                  <img
                    src={doodleData.Image}
                    alt={doodleData.Description || "Today's doodle"}
                    width={doodleData.Width}
                    height={doodleData.Height}
                    className="doodle-hero doodle-hero__img"
                  />
                )
              ) : (
                <div className="home-logo">
                  <DoodleLogo className="logo-long" />
                  <p className="home-logo__by">
                    by{' '}
                    <img
                      src="/assets/images/khalis-mark.png"
                      alt=""
                      width={14}
                      height={14}
                      className="home-logo__mark"
                    />{' '}
                    <strong>Khalis</strong>
                  </p>
                </div>
              )}

              {showDoodle && doodleData && (
                doodleData.SourceLink ? (
                  <a
                    href={doodleData.SourceLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <p className="doodle-credit">
                      Special thanks to {doodleData.SourceText}
                    </p>
                  </a>
                ) : (
                  <p className="doodle-credit">
                    Special thanks to {doodleData.SourceText}
                  </p>
                )
              )}

              <FatehTabs
                className='search-bar-container'
                index={searchTabIndex}
                onChange={(i: number) => {
                  if (i === 1) clickEvent({ action: ACTIONS.ASK_TAB_SELECTED, label: `from_tab:${searchTabIndex}` });
                  dispatch(setSearchTabIndex(i));
                  // Keep the URL in sync so the mode is shareable/bookmarkable and
                  // survives a refresh. A bare `/` still resets to Search (the mode
                  // effect above), so this doesn't reintroduce the persisted-tab bug.
                  router.replace(i === 1 ? '/?mode=khalis-ai' : '/', { scroll: false });
                }}
              >
                <div className="search-tab-header">
                  <FatehTabList>
                    <FatehTab>Search Gurbani</FatehTab>
                    <FatehTab>
                      Ask Khalis AI
                    </FatehTab>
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

                <FatehTabPanel>
                  <SearchBarGroup
                    {...{
                      query,
                      type,
                      source,
                      writer,
                      writers,
                      raag,
                      raags,
                      placeholder,
                      isShowKeyboard,
                      setQueryAs,
                      handleSearchSourceChange,
                      handleSearchTypeChange,
                      handleSearchWriterChange,
                      handleSearchRaagChange,
                      handleSubmit,
                      handleReset,
                      autoDetectGurmukhi,
                      handleAutoDetectGurmukhiToggle,
                    }}
                    history={history}
                    className="search-bar-with-voice"
                    wrapperVariant={searchWrapperVariant}
                    isShowFullResults
                  />
                </FatehTabPanel>

                <FatehTabPanel>
                  <AskKhalisAI
                    className="search-bar-with-voice"
                    wrapperVariant={searchWrapperVariant}
                    footnote={KHALIS_AI_DISCLAIMER}
                  />
                </FatehTabPanel>
              </FatehTabs>
            </form>
          </div>

          <div className="home-below-search">
            <div className='apps-container'>
              <Shortcuts />
            </div>

            <DonationAppeal />
          </div>
          <HomepageBackgroundEffect />
          {/* Change-background feature hidden for now. */}
          {/* <HomepageBackgroundFab /> */}
          <NewDesignBanner />
        </>
      )
      }
    </SearchForm>
  );
};

export default Home;
