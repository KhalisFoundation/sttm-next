'use client';

import React from 'react';
import { useDispatch } from 'react-redux';
import { usePathname } from 'next/navigation';
import { PrimaryButton, Icon, ScrollRow, PopupMenu } from '@sikhi-ui/core';

import { useShabadContext, useShabadFavouriteAction, useMultiView } from '@/hooks';
import {
  setGurbaniVerses,
  setModalOpen,
  setFullScreenMode,
  closeSettingsPanel,
} from '@/features/actions';
import { setStagedBani } from '@/features/pothi/pothiSlice';
import {
  getAng,
  getSourceId,
  toAngURL,
  shortenURL,
  copyToClipboard,
  showToast,
  clickEvent,
  trackEvent,
  ACTIONS,
  toggleFullScreenMode,
  multiviewFormattedShabad,
} from '@/util';
import { TEXTS } from '@/constants';

type IconName = React.ComponentProps<typeof Icon>['name'];

interface ActionsProps {
  className?: string;
}

// One-off actions for the current shabad (as opposed to persistent settings)
// — add to pothi, present, copy, print, share, email… Rendered as a
// persistent icon-button bar in the settings dialog's footer (always visible,
// regardless of which settings section is scrolled into view), not as a
// section of its own.
export const Actions: React.FC<ActionsProps> = ({ className }) => {
  const dispatch = useDispatch();
  const { shabadData, handleCopyAll } = useShabadContext();

  const pathname = usePathname();
  const isSundarGutka = !!pathname?.startsWith('/sundar-gutka/');
  const info = shabadData?.info;
  const gurbani = shabadData?.gurbani ?? [];
  const { isUserFavourite, handleFavourite } = useShabadFavouriteAction();

  // Multi View: add/remove the current shabad, keyed off its first verse.
  const { addShabadToMultiView, removeShabadFromMultiView, isShabadInMultiView } = useMultiView();
  const multiViewShabad = gurbani[0] ? multiviewFormattedShabad(gurbani[0]) : null;
  const isInMultiView = !!multiViewShabad && isShabadInMultiView(multiViewShabad.verseId);

  const handleMultiView = () => {
    if (!multiViewShabad) return;
    if (isInMultiView) {
      removeShabadFromMultiView(multiViewShabad.verseId);
    } else {
      addShabadToMultiView(multiViewShabad);
    }
  };

  const handleAddToPothi = () => {
    trackEvent(ACTIONS.ADD_TO_POTHI_CLICKED, { item_type: 'shabad', source: 'shabad_actions' });
    // Clear any leftover staged bani so the modal opens in shabad mode.
    dispatch(setStagedBani(null));
    dispatch(setGurbaniVerses(gurbani));
    dispatch(setModalOpen('addToPothi'));
  };

  const handleOpenAng = () => {
    if (!info) return;
    // Ang from the first verse (info.source.pageNo is null for multi-ang banis);
    // source from the shabad info (the verse has no `source`).
    const ang = gurbani[0] ? getAng(gurbani[0]) : getAng(info.source);
    const sourceId = getSourceId(info);
    if (ang) {
      trackEvent(ACTIONS.OPEN_ANG_CLICKED, { ang, source: sourceId });
      window.location.href = toAngURL({ ang, source: sourceId });
    }
  };

  const handlePresent = () => {
    // Fire here (not in the shared toggleFullScreenMode util) so we don't
    // double-count with FloatingActions, which fires its own FULLSCREEN_TOGGLED.
    trackEvent(ACTIONS.FULLSCREEN_TOGGLED, { state: 'enter', source: 'shabad_actions' });
    // Close the settings dialog before entering fullscreen.
    dispatch(closeSettingsPanel());
    dispatch(setFullScreenMode(true));
    toggleFullScreenMode(true);
  };

  const handlePrint = () => {
    // Was mislabeled as ACTIONS.SHARE (label:'print'), polluting Share counts.
    trackEvent(ACTIONS.PRINT, { source: 'shabad_actions' });
    window.print();
  };

  const handleShare = () => {
    clickEvent({ action: ACTIONS.SHARE, label: 'shabad-share' });
    const url = shortenURL();
    if (navigator.share) {
      navigator.share({ url });
    } else {
      copyToClipboard(url)
        .then(() => { clickEvent({ action: ACTIONS.COPY_SHORT_URL, label: 'shabad-share' }); showToast(TEXTS.LINK_COPIED); })
        .catch(() => showToast(TEXTS.COPY_FAILURE));
    }
  };

  // Add to Pothi / Add to Multi View collapse behind a single "+" trigger —
  // both are "save this shabad somewhere" actions, so the bar doesn't need a
  // dedicated slot for each. Hidden on Sundar Gutka banis (no single
  // shabadId to key Multi View off), matching the old inline behaviour.
  const addMenuItems = isSundarGutka
    ? []
    : [
        {
          key: 'add-to-pothi',
          label: 'Add to Pothi',
          icon: <Icon name="pothi" className="sui-icon--sm" />,
          onClick: handleAddToPothi,
        },
        {
          key: 'multi-view',
          label: isInMultiView ? 'Remove from Multi View' : 'Add to Multi View',
          icon: <Icon name={isInMultiView ? 'x-circle-solid' : 'plus-circle'} className="sui-icon--sm" />,
          onClick: handleMultiView,
        },
      ];

  // Icon-only actions — labels drive aria-label, not visible text.
  const iconActions: { name: IconName; label: string; onClick: () => void }[] = [
    { name: 'copy', label: 'Copy Text', onClick: handleCopyAll },
    { name: 'printer', label: 'Print', onClick: handlePrint },
    { name: 'share', label: 'Share', onClick: handleShare },
    {
      name: isUserFavourite ? 'star-solid' : 'star',
      label: isUserFavourite ? 'Remove from Favourites' : 'Add to Favourites',
      onClick: handleFavourite,
    },
    { name: 'maximize', label: 'Present', onClick: handlePresent },
  ];

  return (
    <ScrollRow
      wrapperClassName={['settings-actions-bar', className].filter(Boolean).join(' ')}
      className="settings-actions-bar__strip"
      scrollLeftLabel="Scroll actions left"
      scrollRightLabel="Scroll actions right"
    >
      {addMenuItems.length > 0 && (
        <PopupMenu placement="bottom-start" items={addMenuItems}>
          <PrimaryButton
            variant="light"
            mode="icon"
            size="sm"
            shape="rounded-md"
            className="settings-actions-bar__btn"
            aria-label="Add shabad"
          >
            <Icon name="plus" className="sui-icon--sm" />
          </PrimaryButton>
        </PopupMenu>
      )}

      {/* "Open Ang" is omitted on Sundar Gutka banis — they span multiple
          angs, so there's no single ang to open. */}
      {!isSundarGutka && (
        <PrimaryButton
          variant="light"
          size="sm"
          shape="rounded-md"
          className="settings-actions-bar__btn"
          leftIcon={<Icon name="book-home" className="sui-icon--sm" />}
          onClick={handleOpenAng}
        >
          Open Ang
        </PrimaryButton>
      )}

      {iconActions.map(({ name, label, onClick }) => (
        <PrimaryButton
          key={label}
          variant="light"
          mode="icon"
          size="sm"
          shape="rounded-md"
          className="settings-actions-bar__btn"
          aria-label={label}
          onClick={onClick}
        >
          <Icon name={name} className="sui-icon--sm" />
        </PrimaryButton>
      ))}
    </ScrollRow>
  );
};
