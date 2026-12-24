'use client';

import React from 'react';
import { useDispatch } from 'react-redux';
import { usePathname } from 'next/navigation';
import { PrimaryButton, Icon, PopupMenu } from '@khalisfoundation/sikhi-ui';

import { useShabadContext, useShabadFavouriteAction, useMultiView, useSundarGutkaBaniActions } from '@/hooks';
import { useExplainOpenShabad } from '@/hooks/use-explainable-shabad';
import { setGurbaniVerses, setModalOpen, setFullScreenMode, closeSettingsPanel } from '@/features/actions';
import { setStagedBani } from '@/features/pothi/pothiSlice';
import {
  getAng,
  getSourceId,
  toAngURL,
  shortenURL,
  copyToClipboard,
  showToast,
  clickEvent,
  ACTIONS,
  toggleFullScreenMode,
  multiviewFormattedShabad,
} from '@/util';
import { TEXTS } from '@/constants';
import { useIsDesktopPage } from '@/util/desktop-page';

type IconName = React.ComponentProps<typeof Icon>['name'];

interface ShabadActionsProps {
  /** `icons` = a row of icon buttons; `menu` = a single 3-dot overflow menu. */
  mode?: 'icons' | 'menu';
  className?: string;
}

// Favourite / Print / Copy / Share actions for the current shabad. Rendered as
// a row of icon buttons plus a trailing 3-dot overflow menu (desktop), or a
// single 3-dot overflow menu covering everything (mobile).
export const ShabadActions: React.FC<ShabadActionsProps> = ({ mode = 'icons', className }) => {
  const dispatch = useDispatch();
  const isDesktopPage = useIsDesktopPage();
  const { shabadData, handleCopyAll, isDeepDivePicking, setDeepDivePicking } = useShabadContext();

  const pathname = usePathname();
  const isSundarGutka = !!pathname?.startsWith('/sundar-gutka/');
  const info = shabadData?.info;
  const gurbani = shabadData?.gurbani ?? [];
  const { isUserFavourite, handleFavourite } = useShabadFavouriteAction();
  // Null when there's no single shabad to explain (Sundar Gutka, Ang pages).
  const explainOpenShabad = useExplainOpenShabad();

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

  // A Sundar Gutka bani has no `gurbani` verses (it spans several angs), so
  // the shabad actions above do nothing there. Add to Pothi and Multi View
  // work on the bani instead, as in the settings panel's Actions.
  const sgBani = useSundarGutkaBaniActions('shabad-actions');
  const isBani = sgBani.baaniId != null;
  const inMultiView = isBani ? sgBani.isInMultiView : isInMultiView;

  const handlePresent = () => {
    // Close the settings dialog (harmless no-op if it isn't open) before
    // entering fullscreen — mirrors ShabadSettings/Actions.tsx's own Present.
    dispatch(closeSettingsPanel());
    dispatch(setFullScreenMode(true));
    toggleFullScreenMode(true);
  };

  const handlePrint = () => {
    clickEvent({ action: ACTIONS.SHARE, label: 'print' });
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
    if (ang) window.location.href = toAngURL({ ang, source: sourceId });
  };

  // Deep dive mode: the banner above the shabad says a line is wanted, and
  // the next line clicked opens its deep dive (see Baani). Picked again, it
  // turns the mode off.
  const handleDeepDive = () => {
    clickEvent({ action: ACTIONS.DEEP_DIVE_MODE_TOGGLED, label: isDeepDivePicking ? 'off' : 'on' });
    setDeepDivePicking(!isDeepDivePicking);
  };

  const handleReportProblem = () => {
    window.open('https://support.khalisfoundation.org/support/tickets/new', '_blank', 'noopener');
  };

  type ActionItem = {
    label: string;
    onClick: () => void;
    /** Design-system icon name. */
    name?: IconName;
  };

  const actionIcon = ({ name }: ActionItem): React.ReactNode =>
    name ? <Icon name={name} className="sui-icon--sm" /> : null;

  const deepDiveAction: ActionItem = {
    name: 'sparkles',
    label: isDeepDivePicking ? 'Exit Explore Gurbani' : 'Explore Gurbani',
    onClick: handleDeepDive,
  };

  // Opens the Khalis AI panel and explains this shabad there. Its icon is the
  // Khalis AI one (as in the shabad header), apart from Explore's sparkles.
  const explainActions: ActionItem[] = explainOpenShabad
    ? [
        {
          name: 'message',
          label: 'Explain this Shabad',
          onClick: explainOpenShabad,
        },
      ]
    : [];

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
  const pothiAction: ActionItem = {
    name: 'pothi',
    label: 'Add to Pothi',
    onClick: isBani ? sgBani.addToPothi : handleAddToPothi,
  };
  const menuOnlyActions: ActionItem[] = [
    pothiAction,
    ...(isSundarGutka
      ? []
      : [{ name: 'book-home' as IconName, label: 'Open Ang', onClick: handleOpenAng }]),
    ...explainActions,
    deepDiveAction,
    { name: 'question-circle-solid', label: 'Report a Problem', onClick: handleReportProblem },
  ];

  // The desktop icon row's own trailing overflow menu — the remaining
  // actions that don't get a dedicated icon there (unlike menuOnlyActions
  // above, this one drops "Report a Problem" and adds Multi View / Present).
  const overflowActions: ActionItem[] = [
    pothiAction,
    {
      name: inMultiView ? 'x-circle-solid' : 'plus-circle',
      label: inMultiView ? 'Remove from Multi View' : 'Add to Multi View',
      onClick: isBani ? sgBani.toggleMultiView : handleMultiView,
    },
    ...(isSundarGutka
      ? []
      : [{ name: 'book-home' as IconName, label: 'Open Ang', onClick: handleOpenAng }]),
    { name: 'maximize', label: 'Present', onClick: handlePresent },
    ...explainActions,
    deepDiveAction,
  ];

  // Favourites, share, Pothi, Multi View, Explain…: the desktop app's pages
  // (see DesktopPage.tsx) have no sign-in, internet or site pages for them.
  if (isDesktopPage) return null;

  if (mode === 'menu') {
    return (
      <PopupMenu
        placement="bottom-end"
        items={[...actions, ...menuOnlyActions].map((action) => ({
          key: action.label,
          label: action.label,
          icon: actionIcon(action),
          onClick: action.onClick,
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
      {actions.map((action) => (
        <PrimaryButton
          key={action.label}
          variant="outline"
          mode="icon"
          size="sm"
          shape="rounded-md"
          aria-label={action.label}
          onClick={action.onClick}
        >
          {actionIcon(action)}
        </PrimaryButton>
      ))}
      <PopupMenu
        placement="bottom-end"
        items={overflowActions.map((action) => ({
          key: action.label,
          label: action.label,
          icon: actionIcon(action),
          onClick: action.onClick,
        }))}
      >
        <PrimaryButton
          variant="outline"
          mode="icon"
          size="sm"
          shape="rounded-md"
          aria-label="More actions"
        >
          <Icon name="dots-vertical" className="sui-icon--sm" />
        </PrimaryButton>
      </PopupMenu>
    </div>
  );
};
