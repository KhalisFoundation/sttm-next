import React from 'react';
import { buildApiUrl } from '@sttm/banidb';
import type { GurbaniVerse } from '@khalisfoundation/sikhi-ui';

import type { PothiListItem } from '@/pages/MyPothi/PothiFolderList';
import type { SearchPayload } from './search';
import { versesToGurbani } from '@/util';
import { useControllerSocket } from './use-controller-socket';
import { positionOf, resolveVerse } from './verse-position';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { normalizeCeremonyRows } from './ceremony-rows';
import { pickHistoryLabel } from './history-label';
import { useControllerHistory } from './use-controller-history';

export interface ControllerVerse extends GurbaniVerse {
  mangalPosition?: string | null;
  [key: string]: unknown;
}

export interface ShabadData {
  type?: string;
  verses?: ControllerVerse[];
  highlight?: number;
  homeId?: number;
  ceremonyInfo?: { ceremonyID?: number | string };
  baniInfo?: { baniID?: number | string };
}

/**
 * What the controller shows and how it gets there: the socket session, the
 * loaded shabad, bani or ceremony, the announcement state and the history.
 */
export const useControllerContent = ({ initialNamespace }: { initialNamespace?: string }) => {
  const [searchData, setSearchData] = React.useState<SearchPayload | null>(null);
  const [shabadData, setShabadData] = React.useState<ShabadData | null>(null);
  const [isAnnouncementMode, setIsAnnouncementMode] = React.useState(false);
  const [activeAnnouncement, setActiveAnnouncement] = React.useState<string | null>(null);

  const shabadDataRef = React.useRef<ShabadData | null>(null);
  React.useEffect(() => { shabadDataRef.current = shabadData; }, [shabadData]);

  // Monotonic sequence used to discard stale fetch resolutions. Each
  // handleShabad / handleBani / handleCeremony call bumps this counter
  // and captures the bumped value; the resolution checks the captured
  // value against the current ref and bails if a newer call has run.
  // This prevents the desktop's verse-change echoes (which can carry the
  // previously-selected ceremony/bani id) from racing the user's fresh
  // pick and clobbering it.
  const navSeqRef = React.useRef(0);
  // Records the most recent user-initiated navigation target. Lets
  // each handler drop desktop verse-change echoes whose id doesn't match
  // the user's latest pick — without that, a stale echo from before the
  // pick would reload the previous ceremony/bani and clobber the new one.
  // The guard only holds for NAV_ECHO_WINDOW_MS after the pick: past that,
  // a desktop message with a different id is the operator changing the
  // shabad/bani on the desktop, and must be applied.
  const navTargetRef = React.useRef<{
    type: 'shabad' | 'bani' | 'ceremony';
    id: number | string;
    at: number;
  } | null>(null);
  const NAV_ECHO_WINDOW_MS = 2500;
  const isStaleEcho = (type: 'shabad' | 'bani' | 'ceremony', id: number | string) => {
    const target = navTargetRef.current;
    if (!target || Date.now() - target.at >= NAV_ECHO_WINDOW_MS) return false;
    // Compare as strings — the desktop and web don't agree on number vs
    // string ids, and a strict mismatch would drop the matching echo.
    return target.type !== type || String(target.id) !== String(id);
  };
  // Home verse of the currently loaded shabad (the verse it was opened on).
  // The desktop echoes every shabad we open back to us with its own homeId,
  // which isn't always a BaniDB verseId — keep ours across that echo.
  const shabadHomeRef = React.useRef<{ shabadId: number; homeId: number } | null>(null);

  const { historyItems, setHistoryItems, addHistoryEntry, handleIncomingHistory } =
    useControllerHistory();

  // Refs let the history callbacks emit to the controller socket without
  // depending on socket/controllerPin in their closures (those are set up by
  // useControllerSocket below this block). The refs are populated by effects
  // further down once the hook returns its values.
  const historyEmitRef = React.useRef<
    ((event: string, payload: unknown) => void) | null
  >(null);
  const controllerPinRef = React.useRef(0);

  const presentAnnouncement = React.useCallback((text: string) => {
    historyEmitRef.current?.('data', {
      host: 'sttm-web',
      type: 'text',
      pin: controllerPinRef.current,
      text,
      isGurmukhi: false,
      isAnnouncement: true,
    });
    setActiveAnnouncement(text);
    setIsAnnouncementMode(false);
  }, []);

  const handleSearch = (data: SearchPayload) => {
    setSearchData(data);
  };

  const handleCeremony = (
    ceremonyID: number | string,
    highlight?: number,
    fromEcho = false,
    lineCount?: number,
  ) => {
    // Stale-echo guard: when a desktop verse-change echo arrives just
    // after the user has picked a different ceremony, the echo carries
    // the previous ceremony's id. Drop it so we don't overwrite the
    // user's pick.
    if (fromEcho && isStaleEcho('ceremony', ceremonyID)) {
      return;
    }
    if (!fromEcho) {
      navTargetRef.current = { type: 'ceremony', id: ceremonyID, at: Date.now() };
    }
    setIsAnnouncementMode(false);
    setActiveAnnouncement(null);
    const currentCeremony = shabadDataRef.current?.ceremonyInfo?.ceremonyID;
    // If the same ceremony is already loaded, the call is a verse-change
    // echo from desktop (or a duplicate click). Just nudge the highlight
    // instead of refetching the whole ceremony — refetching races with
    // an in-flight fetch and can blow away the normalized rows.
    if (
      currentCeremony === ceremonyID &&
      (shabadDataRef.current?.verses?.length ?? 0) > 0
    ) {
      if (highlight !== undefined || lineCount !== undefined) {
        // Use the incoming verseId if it maps to a local row. Desktop
        // ceremony rows have Realm-local ids that don't share an ID space
        // with web's BaniDB API rows, so fall back to the verse's position
        // (lineCount); with neither, keep the current highlight.
        setShabadData((prev) => {
          if (!prev) return prev;
          const target = resolveVerse(prev.verses ?? [], highlight, lineCount);
          return target === undefined ? prev : { ...prev, highlight: target };
        });
      }
      return;
    }
    setLoading(true);
    setShabadData(null);
    const seq = ++navSeqRef.current;
    const ceremonyUrl = `${process.env.CEREMONIES_URL}${ceremonyID}`;
    fetch(ceremonyUrl)
      .then((r) => r.json())
      .then((data: ShabadData & { verses: unknown[] }) => {
        if (seq !== navSeqRef.current) {
          return;
        }
        if (!data) {
          setLoading(false);
          return;
        }
        // Normalize a missing/empty verses array so downstream code that
        // reads processedVerses[0] doesn't crash on ceremony id 4 (empty
        // endpoint). The empty list still flows into shabadData so we
        // record the history entry and clear the loading state.
        if (!Array.isArray(data.verses)) {
          (data as { verses: unknown[] }).verses = [];
        }
        const normalizedApiRows = normalizeCeremonyRows(data);
        const processedVerses = versesToGurbani(normalizedApiRows, '', 'ceremony') as ControllerVerse[];
        // Validate any caller-supplied highlight against the loaded verse
        // list. The desktop echoes back its Realm-local verseId on
        // ceremony nav (different ID space from the BaniDB HTTP API), so
        // we may receive a highlight that doesn't exist on the web side —
        // fall back to the first verse in that case.
        const firstVerseId = processedVerses[0]?.verseId;
        const validatedHighlight =
          resolveVerse(processedVerses, highlight, lineCount) ?? firstVerseId;
        const processed: ShabadData = {
          ...data,
          type: 'ceremony',
          verses: processedVerses,
          highlight: validatedHighlight,
          homeId: firstVerseId,
        };
        setSearchData(null);
        setShabadData(processed);
        setLoading(false);
        addHistoryEntry(
          Number(ceremonyID),
          'ceremony',
          pickHistoryLabel(data, 'ceremony', ceremonyID)
        );
      })
      .catch((err) => {
        // eslint-disable-next-line no-console
        console.error('Controller: ceremony fetch failed', ceremonyID, err);
        if (seq === navSeqRef.current) setLoading(false);
      });
  };

  const handleShabad = (
    shabadId: number | string,
    highlight?: number,
    homeId?: number,
    fromEcho = false,
  ) => {
    if (fromEcho && isStaleEcho('shabad', shabadId)) {
      return;
    }
    if (!fromEcho) {
      navTargetRef.current = { type: 'shabad', id: shabadId, at: Date.now() };
    }
    setIsAnnouncementMode(false);
    setActiveAnnouncement(null);
    // The desktop sends every line change as a `shabad` message. For the
    // shabad already on screen, only move the highlight: no refetch, no
    // spinner, and the list keeps its scroll position.
    const current = shabadDataRef.current;
    const loadedShabadId = current?.type === 'shabad' ? current.verses?.[0]?.shabadId : undefined;
    if (fromEcho && loadedShabadId != null && Number(loadedShabadId) === Number(shabadId)) {
      // Like a fetch that answered at once: one still in flight for another
      // shabad must not replace this one.
      ++navSeqRef.current;
      setLoading(false);
      const verseIds = new Set(current?.verses?.map((v) => v.verseId));
      if (highlight !== undefined && verseIds.has(highlight)) {
        setShabadData((prev) => (prev ? { ...prev, highlight } : prev));
      }
      return;
    }
    setLoading(true);
    const seq = ++navSeqRef.current;
    const url = encodeURI(buildApiUrl({ id: Number(shabadId), API_URL: process.env.API_URL }));
    fetch(url)
      .then((r) => r.json())
      .then((data: ShabadData) => {
        if (seq !== navSeqRef.current) {
          return;
        }
        if (!data) {
          setLoading(false);
          return;
        }
        // The controller emits `verse.shabadId` per verse, but BaniDB's shabad
        // response doesn't reliably put shabadId on every verse row — so it can
        // be undefined, and emitting `shabadId: undefined` crashes the desktop on
        // select. Stamp the loaded shabad id onto each verse (all verses in a
        // shabad share it). The old app passed the id explicitly; this restores
        // that guarantee.
        const verses =
          (data.verses as Array<Record<string, unknown>> | undefined) ?? [];
        for (const v of verses) {
          if (v.shabadId == null) v.shabadId = Number(shabadId);
        }
        const firstVerseId = data.verses?.[0]?.verseId;
        const verseIds = new Set(data.verses?.map((v) => v.verseId));
        const inShabad = (id?: number) => (id !== undefined && verseIds.has(id) ? id : undefined);
        const prevHome = shabadHomeRef.current;
        const resolvedHomeId =
          (fromEcho && prevHome?.shabadId === Number(shabadId)
            ? inShabad(prevHome.homeId)
            : undefined) ??
          inShabad(homeId) ??
          inShabad(highlight) ??
          firstVerseId;
        shabadHomeRef.current =
          resolvedHomeId !== undefined ? { shabadId: Number(shabadId), homeId: resolvedHomeId } : null;
        const processed: ShabadData = {
          ...data,
          type: 'shabad',
          highlight: highlight ?? firstVerseId,
          homeId: resolvedHomeId,
        };
        setShabadData(processed);
        setLoading(false);
        addHistoryEntry(
          Number(shabadId),
          'shabad',
          pickHistoryLabel(data, 'shabad', shabadId, highlight)
        );
      })
      .catch((err) => {
        // eslint-disable-next-line no-console
        console.error('Controller: shabad fetch failed', shabadId, err);
        if (seq === navSeqRef.current) setLoading(false);
      });
  };

  const handleBani = (
    baniID: number | string,
    highlight?: number,
    fromEcho = false,
    lineCount?: number,
  ) => {
    if (fromEcho && isStaleEcho('bani', baniID)) {
      return;
    }
    if (!fromEcho) {
      navTargetRef.current = { type: 'bani', id: baniID, at: Date.now() };
    }
    setIsAnnouncementMode(false);
    setActiveAnnouncement(null);
    const currentBani = shabadDataRef.current?.baniInfo?.baniID;
    // Same-bani re-trigger (desktop verse echo or duplicate click) — only
    // move the highlight, don't refetch.
    if (
      currentBani === baniID &&
      (shabadDataRef.current?.verses?.length ?? 0) > 0
    ) {
      if (highlight !== undefined || lineCount !== undefined) {
        // Use the incoming verseId if it exists locally, else the verse's
        // position (desktop's ids don't share an ID space with the BaniDB
        // API); with neither, keep the previous highlight.
        setShabadData((prev) => {
          if (!prev) return prev;
          const target = resolveVerse(prev.verses ?? [], highlight, lineCount);
          return target === undefined ? prev : { ...prev, highlight: target };
        });
      }
      return;
    }
    setLoading(true);
    setShabadData(null);
    const seq = ++navSeqRef.current;
    const baniUrl = `${process.env.BANIS_API_URL}/${baniID}`;
    fetch(baniUrl)
      .then((r) => r.json())
      .then((data: ShabadData & { verses: unknown[] }) => {
        if (seq !== navSeqRef.current) {
          return;
        }
        if (!data) {
          setLoading(false);
          return;
        }
        // Match the app-wide bani transform (RenderShabads' getGurbani): strip
        // the 'above' mangal rows and render the full bani. The previous
        // extralong/'above' arguments duplicated the mangal line and dropped
        // verses whose rows lacked the extralong (existsBuddhaDal) flag — the
        // "not showing verses properly" symptom.
        const processedVerses = versesToGurbani(
          (data.verses as Array<{ mangalPosition?: string | null }>).filter(
            (v) => v.mangalPosition !== 'above',
          ),
        ) as ControllerVerse[];
        // Validate any caller-supplied highlight against the loaded verse
        // list — same reasoning as in handleCeremony.
        const firstVerseId = processedVerses[0]?.verseId;
        const validatedHighlight =
          resolveVerse(processedVerses, highlight, lineCount) ?? firstVerseId;
        const processed: ShabadData = {
          ...data,
          type: 'bani',
          verses: processedVerses,
          highlight: validatedHighlight,
          homeId: firstVerseId,
        };
        setSearchData(null);
        setShabadData(processed);
        setLoading(false);
        addHistoryEntry(
          Number(baniID),
          'bani',
          pickHistoryLabel(data, 'bani', baniID)
        );
      })
      .catch((err) => {
        // eslint-disable-next-line no-console
        console.error('Controller: bani fetch failed', baniID, err);
        if (seq === navSeqRef.current) setLoading(false);
      });
  };

  const {
    socket,
    connected,
    namespaceString,
    setNamespaceString,
    loading,
    setLoading,
    pinError,
    codeError,
    error,
    desktopSettings,
    controllerPin,
    connect: handleSubmit,
  } = useControllerSocket({
    initialNamespace,
    // Mark the desktop's verse-change echoes with fromEcho=true so the
    // handlers can drop a stale echo carrying the previous ceremony /
    // bani / shabad id after the user has already picked a new one.
    onShabad: (id, highlight, homeId) => handleShabad(id, highlight, homeId, true),
    onCeremony: (id, highlight, lineCount) => handleCeremony(id, highlight, true, lineCount),
    onBani: (id, highlight, _baniLength, _mangalPosition, lineCount) =>
      handleBani(id, highlight, true, lineCount),
    onHistory: handleIncomingHistory,
    onDisconnect: () => {
      setShabadData(null);
      setSearchData(null);
      // Reset local history without emitting — we don't want disconnecting from
      // the controller to wipe the operator's desktop history. Skip the
      // public clearHistory to bypass its emit side-effect.
      setHistoryItems([]);
    },
  });

  React.useEffect(() => {
    historyEmitRef.current = socket ? socket.emit.bind(socket) : null;
  }, [socket]);

  React.useEffect(() => {
    controllerPinRef.current = controllerPin;
  }, [controllerPin]);

  // Open a saved MyPothi item on the controller: push it to the connected
  // display + the controller's own pane (same as the History tab).
  const openPothiItem = (item: PothiListItem) => {
    if (item.type === 'shabad') {
      clickEvent({ action: ACTIONS.CONTROLLER_POTHI_ITEM_CLICKED, label: `shabad:${item.shabadId}` });
      socket?.emit('data', {
        host: 'sttm-web',
        type: 'shabad',
        pin: controllerPin,
        shabadId: item.shabadId,
        ...(item.verseId ? { verseId: item.verseId } : {}),
      });
      handleShabad(item.shabadId, item.verseId);
    } else {
      clickEvent({ action: ACTIONS.CONTROLLER_POTHI_ITEM_CLICKED, label: `bani:${item.baaniId}` });
      socket?.emit('data', {
        host: 'sttm-web',
        type: 'bani',
        pin: controllerPin,
        baniId: item.baaniId,
      });
      handleBani(item.baaniId, undefined);
    }
  };

  const updateSettings = (settings: Record<string, unknown>) => {
    const settingKeys = Object.keys(settings);
    clickEvent({
      action: ACTIONS.CONTROLLER_SETTINGS_UPDATED,
      label: settingKeys.length === 1 ? settingKeys[0] : `multi:${settingKeys.length}`,
    });
    socket?.emit('data', {
      host: 'sttm-web',
      pin: controllerPin,
      type: 'settings',
      settings,
    });
  };

  // The verse the shabad was opened on (the searched verse for shabads);
  // banis and ceremonies fall back to their first verse.
  const homeVerse =
    shabadData?.verses?.find((v) => v.verseId === shabadData?.homeId) ??
    shabadData?.verses?.[0];

  const goHome = () => {
    const homeVerseId = shabadData?.homeId ?? shabadData?.verses?.[0]?.verseId;
    if (homeVerseId === undefined || !shabadData) return;
    const homeIdx = shabadData.verses?.findIndex((v) => v.verseId === homeVerseId) ?? -1;
    if (homeIdx < 0) return;
    const verse = shabadData.verses![homeIdx];
    socket?.emit('data', {
      host: 'sttm-web',
      type: shabadData.type,
      pin: controllerPin,
      ceremonyId: shabadData.ceremonyInfo?.ceremonyID ?? null,
      baniId: shabadData.baniInfo?.baniID ?? null,
      shabadId: verse.shabadId,
      verseId: homeVerseId,
      // Include the 1-based position so the desktop's ShabadText
      // savedCrossPlatformId effect can fall back to position-based
      // seeking when the BaniDB-global verseId doesn't share an ID
      // space with desktop's Realm rows (ceremonies in particular).
      lineCount: positionOf(shabadData.verses!, homeIdx),
    });
    setShabadData((prev) => (prev ? { ...prev, highlight: homeVerseId } : prev));
  };

  return {
    socket,
    connected,
    namespaceString,
    setNamespaceString,
    loading,
    pinError,
    codeError,
    error,
    desktopSettings,
    controllerPin,
    handleSubmit,
    searchData,
    shabadData,
    setShabadData,
    isAnnouncementMode,
    setIsAnnouncementMode,
    activeAnnouncement,
    setActiveAnnouncement,
    historyItems,
    homeVerse,
    presentAnnouncement,
    handleSearch,
    handleShabad,
    handleBani,
    handleCeremony,
    openPothiItem,
    updateSettings,
    goHome,
  };
};

export type ControllerContent = ReturnType<typeof useControllerContent>;
