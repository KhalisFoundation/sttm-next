import React from 'react';
import { buildApiUrl } from '@sttm/banidb';
import {
  PrimaryButton,
  Icon,
  Spinner,
  FatehTabs,
  FatehTabList,
  FatehTab,
  FatehTabPanel,
  Drawer,
  Badge,
  useIsDesktop,
  useIsMobile,
  UnicodeText,
  type GurbaniVerse,
} from '@khalisfoundation/sikhi-ui';
import GurmukhiSearchInput from './gurmukhi-search-input';

import { TEXTS } from '../../constants';
import SearchInput from './search-input';
import { BaniList } from './bani-list';
import { CeremonyPicker } from './ceremony-picker';
import { HistoryList, type HistoryEntry, type HistoryType } from './history-list';
import { PothiFolderList, type PothiListItem } from '@/pages/MyPothi/PothiFolderList';
import { useIsDesktopPage } from '@/util/desktop-page';
import ShortcutsList from './shortcuts-list';
import { AnnouncementComposer } from './announcement-composer';
import ControllerSearch, { type SearchPayload } from './search';
import ControllerConnectForm from './ControllerConnectForm';
import { directAddressFromUrl } from '@/util/direct-sync';
import ControllerShabad from '@/pages/WebController/shabad';
import { versesToGurbani } from '@/util';
import ControllerPane from './ControllerPane';
import { useControllerSocket } from './use-controller-socket';
import { positionOf, resolveVerse } from './verse-position';
import { clickEvent, ACTIONS } from '@/util/analytics';

const MAX_HISTORY = 50;

interface ControllerVerse extends GurbaniVerse {
  mangalPosition?: string | null;
  [key: string]: unknown;
}

interface ShabadData {
  type?: string;
  verses?: ControllerVerse[];
  highlight?: number;
  homeId?: number;
  ceremonyInfo?: { ceremonyID?: number | string };
  baniInfo?: { baniID?: number | string };
}

interface WebControllerPageProps {
  namespaceString?: string;
}

const WebControllerPage: React.FC<WebControllerPageProps> = (props) => {
  const [searchData, setSearchData] = React.useState<SearchPayload | null>(null);
  const [shabadData, setShabadData] = React.useState<ShabadData | null>(null);
  const [banisTabIndex, setBanisTabIndex] = React.useState(0);
  const [mobileTabIndex, setMobileTabIndex] = React.useState(0);
  const [mobileDrawer, setMobileDrawer] = React.useState<
    'banis' | 'ceremonies' | 'pothis' | 'history' | null
  >(null);
  const [drawerBaniQuery, setDrawerBaniQuery] = React.useState('');
  const [isAnnouncementMode, setIsAnnouncementMode] = React.useState(false);
  const [activeAnnouncement, setActiveAnnouncement] = React.useState<string | null>(null);
  // Banis drawer on phones: 0 = All Banis, 1 = My Pothis.
  const [drawerBanisTab, setDrawerBanisTab] = React.useState(0);
  const isTablet = !useIsDesktop();
  // Phones have no room for a 4th bottom tab, so My Pothis moves into the
  // Banis drawer as a tab there; tablets keep it in the bottom bar.
  const isMobile = useIsMobile();
  // My Pothis needs sign-in and the internet, which the page the desktop
  // serves doesn't have.
  const showPothis = !useIsDesktopPage();
  const MOBILE_DRAWER_LABELS = {
    banis: 'Banis',
    ceremonies: 'Ceremonies',
    pothis: 'My Pothis',
    history: 'History',
  } as const;
  const MOBILE_DRAWERS = isMobile || !showPothis
    ? (['banis', 'ceremonies', 'history'] as const)
    : (['banis', 'ceremonies', 'pothis', 'history'] as const);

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

  const [historyItems, setHistoryItems] = React.useState<HistoryEntry[]>([]);

  // Refs let the history callbacks emit to the controller socket without
  // depending on socket/controllerPin in their closures (those are set up by
  // useControllerSocket below this block). The refs are populated by effects
  // further down once the hook returns its values.
  const historyEmitRef = React.useRef<
    ((event: string, payload: unknown) => void) | null
  >(null);
  const controllerPinRef = React.useRef(0);

  const addHistoryEntry = React.useCallback(
    (id: number, type: HistoryType, label: string) => {
      setHistoryItems((prev) => {
        const filtered = prev.filter((it) => !(it.id === id && it.type === type));
        const next = [{ id, type, label, addedAt: Date.now() }, ...filtered];
        return next.length > MAX_HISTORY ? next.slice(0, MAX_HISTORY) : next;
      });
      // NOTE: we deliberately do NOT broadcast `type: 'history'` over the socket
      // yet. The currently-released STTM Desktop dispatches an incoming control
      // message as `listenerActions[socketData.type](socketData)` with no guard,
      // so a type it doesn't know — `history` is web-only; the old web never sent
      // it — resolves to `undefined(...)` and crashes the desktop the moment a
      // shabad/bani/ceremony is selected. History sync is web↔web only (no
      // desktop version emits or consumes it), so suppressing the emit costs
      // nothing user-facing while keeping the local history list working.
      // Re-enable this once the guarded desktop (which ignores unknown types)
      // is released. See KhalisFoundation/sttm-next controller work + the
      // desktop `use-socket-listeners` handler guard.
    },
    []
  );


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

  const handleIncomingHistory = React.useCallback((message: {
    action: 'sync' | 'add' | 'remove' | 'clear';
    entries?: { shabadId: number; verseId?: number; label: string; kind: HistoryType }[];
    entry?: { shabadId: number; verseId?: number; label: string; kind: HistoryType };
  }) => {
    if (message.action === 'sync' && Array.isArray(message.entries)) {
      const mapped: HistoryEntry[] = message.entries.map((e) => ({
        id: e.shabadId,
        type: e.kind,
        label: e.label,
        addedAt: Date.now(),
      }));
      setHistoryItems(mapped);
      return;
    }
    if (message.action === 'add' && message.entry) {
      const e = message.entry;
      setHistoryItems((prev) => {
        if (prev.some((it) => it.id === e.shabadId && it.type === e.kind)) return prev;
        const next = [
          { id: e.shabadId, type: e.kind, label: e.label, addedAt: Date.now() },
          ...prev,
        ];
        return next.length > MAX_HISTORY ? next.slice(0, MAX_HISTORY) : next;
      });
      return;
    }
    if (message.action === 'remove' && message.entry) {
      const e = message.entry;
      setHistoryItems((prev) =>
        prev.filter((it) => !(it.id === e.shabadId && it.type === e.kind))
      );
      return;
    }
    if (message.action === 'clear') {
      setHistoryItems([]);
    }
  }, []);

  const pickHistoryLabel = (
    data: unknown,
    type: 'shabad' | 'bani' | 'ceremony',
    fallback: string | number,
    preferVerseId?: number
  ): string => {
    if (!data || typeof data !== 'object') return String(fallback);
    const obj = data as Record<string, unknown>;
    const verses = (obj.verses as Array<Record<string, unknown>> | undefined) ?? [];
    const targetVerse =
      (preferVerseId !== undefined &&
        verses.find((v) => Number(v.verseId) === preferVerseId)) ||
      verses[0];
    const nestedVerse =
      (targetVerse?.verse as Record<string, unknown> | undefined) ?? undefined;
    const verseCandidates: unknown[] = [
      nestedVerse?.gurmukhi,
      nestedVerse?.gurmukhiUni,
      targetVerse?.gurmukhi,
      targetVerse?.Gurmukhi,
    ];
    const verseLabel = verseCandidates.find(
      (v) => typeof v === 'string' && (v as string).trim().length > 0
    );
    if (verseLabel) return verseLabel as string;
    const infoKey = type === 'bani' ? 'baniInfo' : type === 'ceremony' ? 'ceremonyInfo' : 'shabadInfo';
    const info = (obj[infoKey] as Record<string, unknown> | undefined) ?? {};
    const infoCandidates: unknown[] = [
      info.shabadName,
      info.gurmukhiUni,
      info.gurmukhi,
      info.title,
      info.baniName,
      info.ceremonyName,
    ];
    const infoLabel = infoCandidates.find(
      (v) => typeof v === 'string' && (v as string).trim().length > 0
    );
    return (infoLabel as string) ?? String(fallback);
  };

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
        // Some ceremonies (e.g. Anand Karaj id 1) interleave description-only
        // rows that have no gurmukhi/unicode content — the title and body
        // live as raw HTML inside translation.en.bdb (e.g. "<h1>Why
        // Laavan?</h1><div>…</div>"). Desktop's Realm-backed loader skips
        // these; the HTTP API surfaces them. Promote the <h1> title into
        // gurmukhi/unicode so the row renders as a section label in the
        // verse list instead of escaped HTML markup.
        const ceremonyInfo = (data as {
          ceremonyInfo?: {
            unicode?: string;
            gurmukhi?: string;
            english?: string;
            en?: string;
            hindi?: string;
            hi?: string;
            ipa?: string;
            ur?: string;
          };
        }).ceremonyInfo;
        const ceremonyTitleUnicode = ceremonyInfo?.unicode;
        const ceremonyTitleGurmukhi = ceremonyInfo?.gurmukhi;
        const ceremonyTitleTransliteration = {
          english: ceremonyInfo?.english ?? ceremonyInfo?.en,
          en: ceremonyInfo?.en ?? ceremonyInfo?.english,
          hindi: ceremonyInfo?.hindi ?? ceremonyInfo?.hi,
          hi: ceremonyInfo?.hi ?? ceremonyInfo?.hindi,
          ipa: ceremonyInfo?.ipa,
          ur: ceremonyInfo?.ur,
        };
        const normalizedApiRows = (data.verses ?? []).map((row: unknown, idx: number) => {
          const r = row as {
            verse?: {
              verse?: { gurmukhi?: unknown; unicode?: unknown };
              translation?: { en?: { bdb?: unknown } };
            };
          };
          const v = r?.verse?.verse;
          if (!v) return row;
          // First row of the ceremony is the title — the verses API returns
          // its gurmukhi but leaves unicode null. Fall back to
          // ceremonyInfo.unicode so the row actually renders under the
          // `unicode={true}` GurbaniVerseList flag.
          if (idx === 0 && v.unicode == null && (ceremonyTitleUnicode || ceremonyTitleGurmukhi)) {
            const rTL = r as {
              verse?: { transliteration?: Record<string, unknown> };
            };
            const currentTransliteration = rTL.verse?.transliteration ?? {};
            return {
              ...r,
              verse: {
                ...r.verse,
                verse: {
                  ...v,
                  unicode: ceremonyTitleUnicode ?? v.gurmukhi ?? '',
                  gurmukhi: v.gurmukhi ?? ceremonyTitleGurmukhi ?? '',
                },
                transliteration: {
                  ...ceremonyTitleTransliteration,
                  ...currentTransliteration,
                },
              },
            };
          }
          if (v.gurmukhi != null || v.unicode != null) return row;
          const html = String(r?.verse?.translation?.en?.bdb ?? '');
          const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
          const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : '';
          if (!title) return row;
          const body = html
            .replace(/<h1[^>]*>[\s\S]*?<\/h1>/i, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          return {
            ...r,
            // Mark the row as a description-only section label so the
            // verse-click emit sends it by position only — synthetic
            // verseIds 1/2/3 would otherwise land on real verses on the
            // desktop side.
            isDescription: true,
            verse: {
              ...r.verse,
              verse: { gurmukhi: title, unicode: title },
              translation: {
                ...r.verse?.translation,
                en: { ...r.verse?.translation?.en, bdb: body },
              },
            },
          };
        });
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
    retrying,
    pinError,
    codeError,
    error,
    desktopSettings,
    controllerPin,
    connect: handleSubmit,
  } = useControllerSocket({
    initialNamespace: props.namespaceString,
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

  let errorMessage: string | undefined;
  if (error) {
    errorMessage = (pinError && TEXTS.CONTROLLER_ERROR('pin')) ||
      (codeError && TEXTS.CONTROLLER_ERROR('code')) ||
      TEXTS.CONTROLLER_ERROR();
  }

  if (loading && !connected) return (
    <div className="controller-loading">
      <Spinner />
      {retrying && <p className="sync-form-error">{TEXTS.SYNC_RETRYING}</p>}
    </div>
  );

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

  const goHomeTracked = () => {
    clickEvent({ action: ACTIONS.CONTROLLER_VERSE_NAV, label: 'home' });
    goHome();
  };
  // The home-verse badge doubles as the "jump to home verse" control.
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
    <>
      {connected ? (
        isTablet ? (
          <div className="controller-mobile-layout">
            <ControllerPane
              shabadData={shabadData}
              desktopSettings={desktopSettings}
              updateSettings={updateSettings}
              shabadControlsProps={props as unknown as Record<string, unknown>}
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
                  <div className="controller-mobile-layout__list">
                    {isAnnouncementMode ? (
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
                    )}
                  </div>
                  <ShortcutsList
                    socket={socket}
                    controllerPin={controllerPin}
                    compact
                    isAnnouncementMode={isAnnouncementMode || activeAnnouncement !== null}
                    onAnnouncementToggle={() => {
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
                (isMobile && showPothis ? (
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
        ) : (
          <div className="controller-layout">
            <div className="controller controller--split controller--shabad">
              <ControllerPane
                shabadData={shabadData}
                desktopSettings={desktopSettings}
                updateSettings={updateSettings}
                shabadControlsProps={props as unknown as Record<string, unknown>}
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
                    </>
                  )}
                </div>
                <div className="controller-content--list">
                  {isAnnouncementMode ? (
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
                  )}
                </div>
                <div className="controller-content controller-content--shortcuts">
                  <ShortcutsList
                    socket={socket}
                    controllerPin={controllerPin}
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
                    {['Banis', 'Ceremonies', ...(showPothis ? ['My Pothis'] : []), 'History'].map(
                      (label) => (
                        <FatehTab key={label}>{label}</FatehTab>
                      )
                    )}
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
                  {/* A list, so the panels after it keep their place without it. */}
                  {(showPothis ? ['pothis'] : []).map((panel) => (
                    <FatehTabPanel key={panel}>
                      <PothiFolderList
                        sources={['mypothi']}
                        className="controller-folder-grid"
                        onItemOpen={openPothiItem}
                      />
                    </FatehTabPanel>
                  ))}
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
        )
      ) : (
        <ControllerConnectForm
          namespaceString={namespaceString}
          errorMessage={errorMessage}
          codeError={codeError}
          pinError={pinError}
          onCodeChange={(code) => setNamespaceString(code)}
          onSubmit={handleSubmit}
          direct={Boolean(directAddressFromUrl())}
        />
      )}
    </>
  );
};

export default WebControllerPage;
