import React from 'react';
import {
  PrimaryButton,
  Icon,
  FatehTabs,
  FatehTabList,
  FatehTab,
  FatehTabPanel,
} from '@khalisfoundation/sikhi-ui';

import SearchInput from './search-input';
import { BaniList } from './bani-list';
import { CeremonyPicker } from './ceremony-picker';
import { HistoryList } from './history-list';
import { PothiFolderList } from '@/pages/MyPothi/PothiFolderList';
import ControllerSearch from './search';
import ControllerPane from './ControllerPane';
import { HomeVerseBadge, CurrentShabadList, ControllerShortcuts } from './CurrentShabadPanel';
import type { ControllerContent } from './use-controller-content';

interface ControllerDesktopLayoutProps {
  controller: ControllerContent;
  shabadControlsProps: Record<string, unknown>;
  banisTabIndex: number;
  setBanisTabIndex: (index: number) => void;
}

// Desktop: the shabad pane and Current Shabad on the left, search and the
// Banis / Ceremonies / My Pothis / History tabs on the right.
export const ControllerDesktopLayout: React.FC<ControllerDesktopLayoutProps> = ({
  controller,
  shabadControlsProps,
  banisTabIndex,
  setBanisTabIndex,
}) => {
  const {
    socket,
    controllerPin,
    shabadData,
    desktopSettings,
    updateSettings,
    activeAnnouncement,
    isAnnouncementMode,
    setIsAnnouncementMode,
    searchData,
    historyItems,
    handleSearch,
    handleShabad,
    handleBani,
    handleCeremony,
    openPothiItem,
  } = controller;

  return (
    <div className="controller-layout">
      <div className="controller controller--split controller--shabad">
        <ControllerPane
          shabadData={shabadData}
          desktopSettings={desktopSettings}
          updateSettings={updateSettings}
          shabadControlsProps={shabadControlsProps}
          className="controller-shabad-pane"
          activeAnnouncement={activeAnnouncement}
        />

        <div className="controller-content controller-content--info">
          <div className="controller-content--header">
            {isAnnouncementMode ? (
              <PrimaryButton
                variant="ghost"
                size="sm"
                shape="rounded-lg"
                className="controller-content--header__back-btn"
                leftIcon={<Icon name="left-arrow" className="sui-icon--sm" />}
                onClick={() => setIsAnnouncementMode(false)}
              >
                Back to shabad
              </PrimaryButton>
            ) : (
              <>
                <HomeVerseBadge controller={controller} />
              </>
            )}
          </div>
          <div className="controller-content--list">
            <CurrentShabadList controller={controller} />
          </div>
          <div className="controller-content controller-content--shortcuts">
            <ControllerShortcuts controller={controller} />
          </div>
        </div>
      </div>

      <div className="controller-layout__right">
        <div className="controller controller--search">
          <div className="controller-search__input">
            <SearchInput onSearch={handleSearch} />
          </div>
          <div className="controller-search__results">
            {searchData && (
              <ControllerSearch
                searchData={searchData}
                socket={socket}
                controllerPin={controllerPin}
                onShabadOpen={handleShabad}
              />
            )}
          </div>
        </div>

        <div className="controller controller--banis">
          <FatehTabs index={banisTabIndex} onChange={setBanisTabIndex} className="controller-banis-tabs">
            <FatehTabList variant="pilled">
              <FatehTab>Banis</FatehTab>
              <FatehTab>Ceremonies</FatehTab>
              <FatehTab>My Pothis</FatehTab>
              <FatehTab>History</FatehTab>
            </FatehTabList>
            <FatehTabPanel>
              <BaniList
                socket={socket}
                controllerPin={controllerPin}
                onBaniSelect={(id) => handleBani(id, undefined)}
              />
            </FatehTabPanel>
            <FatehTabPanel>
              <CeremonyPicker
                socket={socket}
                controllerPin={controllerPin}
                onCeremonySelect={(id) => handleCeremony(id, undefined)}
              />
            </FatehTabPanel>
            <FatehTabPanel>
              <PothiFolderList
                sources={['mypothi']}
                className="controller-folder-grid"
                onItemOpen={openPothiItem}
              />
            </FatehTabPanel>
            <FatehTabPanel>
              <HistoryList
                items={historyItems}
                socket={socket}
                controllerPin={controllerPin}
                onShabadOpen={(id) => handleShabad(id)}
                onBaniSelect={(id) => handleBani(id, undefined)}
                onCeremonySelect={(id) => handleCeremony(id, undefined)}
              />
            </FatehTabPanel>
          </FatehTabs>
        </div>
      </div>
    </div>
  );
};
