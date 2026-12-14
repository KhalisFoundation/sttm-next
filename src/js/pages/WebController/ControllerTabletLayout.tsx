import React from 'react';
import {
  PrimaryButton,
  Icon,
  FatehTabs,
  FatehTabList,
  FatehTab,
  FatehTabPanel,
  Drawer,
} from '@khalisfoundation/sikhi-ui';
import GurmukhiSearchInput from './gurmukhi-search-input';

import SearchInput from './search-input';
import { BaniList } from './bani-list';
import { CeremonyPicker } from './ceremony-picker';
import { HistoryList } from './history-list';
import { PothiFolderList } from '@/pages/MyPothi/PothiFolderList';
import ControllerSearch from './search';
import ControllerPane from './ControllerPane';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { HomeVerseBadge, CurrentShabadList, ControllerShortcuts } from './CurrentShabadPanel';
import type { ControllerContent } from './use-controller-content';

export type MobileDrawer = 'banis' | 'ceremonies' | 'pothis' | 'history' | null;

interface ControllerTabletLayoutProps {
  controller: ControllerContent;
  shabadControlsProps: Record<string, unknown>;
  isMobile: boolean;
  mobileTabIndex: number;
  setMobileTabIndex: (index: number) => void;
  mobileDrawer: MobileDrawer;
  setMobileDrawer: (drawer: MobileDrawer) => void;
  drawerBaniQuery: string;
  setDrawerBaniQuery: (query: string) => void;
  drawerBanisTab: number;
  setDrawerBanisTab: (index: number) => void;
}

// Tablets and phones: the shabad pane on top, then Current Shabad / New
// Shabad tabs, with banis, ceremonies, pothis and history in a drawer.
export const ControllerTabletLayout: React.FC<ControllerTabletLayoutProps> = ({
  controller,
  shabadControlsProps,
  isMobile,
  mobileTabIndex,
  setMobileTabIndex,
  mobileDrawer,
  setMobileDrawer,
  drawerBaniQuery,
  setDrawerBaniQuery,
  drawerBanisTab,
  setDrawerBanisTab,
}) => {
  const {
    socket,
    controllerPin,
    shabadData,
    desktopSettings,
    updateSettings,
    activeAnnouncement,
    searchData,
    historyItems,
    handleSearch,
    handleShabad,
    handleBani,
    handleCeremony,
    openPothiItem,
  } = controller;
  const MOBILE_DRAWER_LABELS = {
    banis: 'Banis',
    ceremonies: 'Ceremonies',
    pothis: 'My Pothis',
    history: 'History',
  } as const;
  const MOBILE_DRAWERS = isMobile
    ? (['banis', 'ceremonies', 'history'] as const)
    : (['banis', 'ceremonies', 'pothis', 'history'] as const);

  // Tablet/phone: after opening something from the New Shabad tab (search
  // result or a drawer pick), close the drawer and show Current Shabad.
  const showCurrentShabad = () => {
    setMobileDrawer(null);
    setMobileTabIndex(0);
  };

  const drawerBaniList = (
    <>
      <GurmukhiSearchInput
        className="controller-mobile-drawer__search-wrap"
        inputClassName="controller-mobile-drawer__search"
        placeholder="Search banis..."
        hideActions
        shape="rounded-lg"
        value={drawerBaniQuery}
        onChange={setDrawerBaniQuery}
      />
      <BaniList
        socket={socket}
        controllerPin={controllerPin}
        query={drawerBaniQuery}
        hideSearch
        onBaniSelect={(id) => {
          handleBani(id, undefined);
          showCurrentShabad();
        }}
      />
    </>
  );
  const drawerPothiList = (
    <PothiFolderList
      sources={['mypothi']}
      className="controller-folder-grid"
      onItemOpen={(item) => {
        openPothiItem(item);
        showCurrentShabad();
      }}
    />
  );

  return (
    <div className="controller-mobile-layout">
      <ControllerPane
        shabadData={shabadData}
        desktopSettings={desktopSettings}
        updateSettings={updateSettings}
        shabadControlsProps={shabadControlsProps}
        className="controller-mobile-layout__pane"
        activeAnnouncement={activeAnnouncement}
        compactIcon
      />

      <FatehTabs
        index={mobileTabIndex}
        onChange={setMobileTabIndex}
        className="controller-mobile-layout__tabs"
      >
        <FatehTabList variant="boxed">
          <FatehTab>Current Shabad</FatehTab>
          <FatehTab>New Shabad</FatehTab>
        </FatehTabList>
        <FatehTabPanel>
          <div className="controller-mobile-layout__current-shabad">
            <HomeVerseBadge controller={controller} />
            <div className="controller-mobile-layout__list">
              <CurrentShabadList controller={controller} />
            </div>
            <ControllerShortcuts controller={controller} compact />
          </div>
        </FatehTabPanel>
        <FatehTabPanel>
          <div className="controller-mobile-layout__new-shabad">
            <SearchInput onSearch={handleSearch} wrapperVariant="default" />
            {searchData && (
              <ControllerSearch
                searchData={searchData}
                socket={socket}
                controllerPin={controllerPin}
                onShabadOpen={(id, verseId) => {
                  handleShabad(id, verseId);
                  showCurrentShabad();
                }}
              />
            )}
            <FatehTabs
              index={-1}
              onChange={(i: number) => {
                const next = MOBILE_DRAWERS[i] ?? null;
                if (next) clickEvent({ action: ACTIONS.CONTROLLER_DRAWER_OPENED, label: next });
                setMobileDrawer(next);
              }}
              className="controller-banis-tabs controller-mobile-layout__bottom-tabs"
            >
              <FatehTabList variant="pilled">
                {/* Built from MOBILE_DRAWERS so tab indexes always line up with
                    onChange — FatehTabList numbers children by position, and a
                    conditional `false` child would still take up a slot. */}
                {MOBILE_DRAWERS.map((drawer) => (
                  <FatehTab key={drawer}>{MOBILE_DRAWER_LABELS[drawer]}</FatehTab>
                ))}
              </FatehTabList>
            </FatehTabs>
          </div>
        </FatehTabPanel>
      </FatehTabs>

      <Drawer
        isOpen={mobileDrawer !== null}
        onClose={() => setMobileDrawer(null)}
        side="bottom"
        size="full"
        variant="mist"
        backdrop={false}
        className="controller-mobile-drawer"
        headerLeft={
          <PrimaryButton
            variant="muted"
            size="sm"
            shape="circle"
            leftIcon={<Icon name="left-arrow" className="sui-icon--sm" />}
            onClick={() => setMobileDrawer(null)}
          >
            Back to Shabad Player
          </PrimaryButton>
        }
      >
        {mobileDrawer === 'banis' &&
          (isMobile ? (
            <FatehTabs
              index={drawerBanisTab}
              onChange={setDrawerBanisTab}
              className="controller-mobile-drawer__banis-tabs"
            >
              <FatehTabList variant="boxed">
                <FatehTab>All Banis</FatehTab>
                <FatehTab>My Pothis</FatehTab>
              </FatehTabList>
              <FatehTabPanel>{drawerBaniList}</FatehTabPanel>
              <FatehTabPanel>{drawerPothiList}</FatehTabPanel>
            </FatehTabs>
          ) : (
            drawerBaniList
          ))}
        {mobileDrawer === 'ceremonies' && (
          <CeremonyPicker
            socket={socket}
            controllerPin={controllerPin}
            onCeremonySelect={(id) => {
              handleCeremony(id, undefined);
              showCurrentShabad();
            }}
          />
        )}
        {mobileDrawer === 'pothis' && drawerPothiList}
        {mobileDrawer === 'history' && (
          <HistoryList
            items={historyItems}
            socket={socket}
            controllerPin={controllerPin}
            onShabadOpen={(id) => {
              handleShabad(id);
              showCurrentShabad();
            }}
            onBaniSelect={(id) => {
              handleBani(id, undefined);
              showCurrentShabad();
            }}
            onCeremonySelect={(id) => {
              handleCeremony(id, undefined);
              showCurrentShabad();
            }}
            onClose={() => setMobileDrawer(null)}
          />
        )}
      </Drawer>
    </div>
  );
};
