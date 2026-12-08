import React from 'react';
import { Icon, Spinner, Badge, UnicodeText } from '@khalisfoundation/sikhi-ui';

import ShortcutsList from './shortcuts-list';
import { AnnouncementComposer } from './announcement-composer';
import ControllerShabad from '@/pages/WebController/shabad';
import { clickEvent, ACTIONS } from '@/util/analytics';
import type { ControllerContent } from './use-controller-content';

interface ControllerProps {
  controller: ControllerContent;
}

// The home-verse badge doubles as the "jump to home verse" control.
export const HomeVerseBadge: React.FC<ControllerProps> = ({ controller }) => {
  const { homeVerse, goHome } = controller;
  const goHomeTracked = () => {
    clickEvent({ action: ACTIONS.CONTROLLER_VERSE_NAV, label: 'home' });
    goHome();
  };
  const homeBadgeProps = {
    role: 'button',
    tabIndex: 0,
    'aria-label': 'Home verse',
    onClick: goHomeTracked,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        goHomeTracked();
      }
    },
  };
  return (
    <Badge
      variant="amber"
      shape="pill"
      className="controller-content--header__title"
      {...homeBadgeProps}
    >
      <Icon name="home" className="sui-icon--sm" />
      <span className="controller-content--header__shabad-title">
        <UnicodeText>{homeVerse?.verse?.unicode || ''}</UnicodeText>
      </span>
    </Badge>
  );
};

// The announcement composer, a spinner, or the verses of what is on screen.
export const CurrentShabadList: React.FC<ControllerProps> = ({ controller }) => {
  const {
    isAnnouncementMode,
    presentAnnouncement,
    loading,
    shabadData,
    setShabadData,
    socket,
    controllerPin,
  } = controller;
  return isAnnouncementMode ? (
    <AnnouncementComposer onPresent={presentAnnouncement} />
  ) : loading ? (
    <div className="controller-loading controller-loading--inline">
      <Spinner />
    </div>
  ) : (
    shabadData && shabadData.verses && shabadData.verses.length > 0 ? (
      <ControllerShabad
        data={{
          verses: shabadData.verses,
          ceremonyInfo: shabadData.ceremonyInfo,
          baniInfo: shabadData.baniInfo,
        }}
        socket={socket}
        controllerPin={controllerPin}
        resultType={shabadData.type ?? 'shabad'}
        highlight={shabadData.highlight}
        homeId={shabadData.homeId}
        onActiveVerseChange={(verseId) =>
          setShabadData((prev) => (prev ? { ...prev, highlight: verseId } : prev))
        }
      />
    ) : shabadData ? (
      <div className="controller-empty">No verses to display.</div>
    ) : null
  );
};

export const ControllerShortcuts: React.FC<ControllerProps & { compact?: boolean }> = ({
  controller,
  compact,
}) => {
  const {
    socket,
    controllerPin,
    isAnnouncementMode,
    activeAnnouncement,
    setActiveAnnouncement,
    setIsAnnouncementMode,
    handleShabad,
    handleBani,
    handleCeremony,
  } = controller;
  return (
    <ShortcutsList
      socket={socket}
      controllerPin={controllerPin}
      compact={compact}
      isAnnouncementMode={isAnnouncementMode || activeAnnouncement !== null}
      onAnnouncementToggle={() => {
        // Open composer (clears any displayed announcement) if not already in it; else close.
        setActiveAnnouncement(null);
        setIsAnnouncementMode((v) => !v);
      }}
      onShowAnnouncement={(text) => {
        setIsAnnouncementMode(false);
        setActiveAnnouncement(text);
      }}
      onProjectShabad={(shabadId, verseId) => handleShabad(shabadId, verseId)}
      onProjectBani={(baniId) => handleBani(baniId, undefined)}
      onProjectCeremony={(ceremonyId, verseId) => handleCeremony(ceremonyId, verseId)}
    />
  );
};
