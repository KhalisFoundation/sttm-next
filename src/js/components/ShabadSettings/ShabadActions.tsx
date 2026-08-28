'use client';

import React from 'react';
import { useDispatch } from 'react-redux';
import { usePathname } from 'next/navigation';
import { PrimaryButton, Icon, PopupMenu } from '@sikhi-ui/core';

import { useShabadContext, useShabadFavouriteAction } from '@/hooks';
import { setGurbaniVerses, setModalOpen } from '@/features/actions';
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
} from '@/util';
import { TEXTS } from '@/constants';

type IconName = React.ComponentProps<typeof Icon>['name'];

interface ShabadActionsProps {
  /** `icons` = a row of icon buttons; `menu` = a single 3-dot overflow menu. */
  mode?: 'icons' | 'menu';
  className?: string;
}

// Favourite / Print / Copy / Share actions for the current shabad. Rendered as
// a row of icon buttons (desktop) or a 3-dot overflow menu (mobile).
export const ShabadActions: React.FC<ShabadActionsProps> = ({ mode = 'icons', className }) => {
  const dispatch = useDispatch();
  const { shabadData, handleCopyAll } = useShabadContext();

  const pathname = usePathname();
  const isSundarGutka = !!pathname?.startsWith('/sundar-gutka/');
  const info = shabadData?.info;
  const gurbani = shabadData?.gurbani ?? [];
  const { isUserFavourite, handleFavourite } = useShabadFavouriteAction();

  const handlePrint = () => {
    // Was mislabeled as ACTIONS.SHARE (label:'print'), polluting Share counts.
    trackEvent(ACTIONS.PRINT, { source: 'shabad_toolbar' });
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

  const handleAddToPothi = () => {
    trackEvent(ACTIONS.ADD_TO_POTHI_CLICKED, { item_type: 'shabad', source: 'shabad_toolbar' });
    dispatch(setStagedBani(null));
    dispatch(setGurbaniVerses(gurbani));
    dispatch(setModalOpen('addToPothi'));
  };

  const handleOpenAng = () => {
    if (!info) return;
    // Ang from the first verse (info.source.pageNo is null for multi-ang banis
    // like Sundar Gutka compositions); source from the shabad info (the verse
    // itself has no `source`).
    const ang = gurbani[0] ? getAng(gurbani[0]) : getAng(info.source);
    const sourceId = getSourceId(info);
    if (ang) {
      trackEvent(ACTIONS.OPEN_ANG_CLICKED, { ang, source: sourceId });
      window.location.href = toAngURL({ ang, source: sourceId });
    }
  };

  const handleReportProblem = () => {
    trackEvent(ACTIONS.REPORT_PROBLEM_CLICKED, { source: 'shabad_toolbar' });
    window.open('https://support.khalisfoundation.org/support/tickets/new', '_blank', 'noopener');
  };

  type ActionItem = { name: IconName; label: string; onClick: () => void };

  // Shown both as the icon row (desktop) and inside the popup.
  const actions: ActionItem[] = [
    {
      name: isUserFavourite ? 'star-solid' : 'star',
      label: isUserFavourite ? 'Remove from favourites' : 'Add to favourites',
      onClick: handleFavourite,
    },
    { name: 'printer', label: 'Print', onClick: handlePrint },
    { name: 'copy', label: 'Copy', onClick: handleCopyAll },
    { name: 'share', label: 'Share', onClick: handleShare },
  ];

  // Extra actions that only appear in the popup (not the desktop icon row).
  // "Open Ang" is omitted on Sundar Gutka banis — they span multiple angs, so
  // there's no single ang to open.
  const menuOnlyActions: ActionItem[] = [
    { name: 'pothi', label: 'Add to Pothi', onClick: handleAddToPothi },
    ...(isSundarGutka
      ? []
      : [{ name: 'book-home' as IconName, label: 'Open Ang', onClick: handleOpenAng }]),
    { name: 'question-circle-solid', label: 'Report a Problem', onClick: handleReportProblem },
  ];

  if (mode === 'menu') {
    return (
      <PopupMenu
        placement="bottom-end"
        items={[...actions, ...menuOnlyActions].map(({ name, label, onClick }) => ({
          key: label,
          label,
          icon: <Icon name={name} className="sui-icon--sm" />,
          onClick,
        }))}
      >
        <PrimaryButton
          className={className}
          variant="light"
          mode="icon"
          size="sm"
          shape="circle"
          aria-label="More actions"
        >
          <Icon name="dots-vertical" className="sui-icon--sm" />
        </PrimaryButton>
      </PopupMenu>
    );
  }

  return (
    <div className={['shabad-actions', className].filter(Boolean).join(' ')}>
      {actions.map(({ name, label, onClick }) => (
        <PrimaryButton
          key={label}
          variant="outline"
          mode="icon"
          size="sm"
          shape="rounded-md"
          aria-label={label}
          onClick={onClick}
        >
          <Icon name={name} className="sui-icon--sm" />
        </PrimaryButton>
      ))}
    </div>
  );
};
