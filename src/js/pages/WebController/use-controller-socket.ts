import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { TEXTS } from '../../constants';
import { showToast } from '@/util';
import { ROUTES } from '@/routes';
import { joinSyncSession, SYNC_SOCKET_OPTIONS, isSessionGone } from '@/util/sync-join';
import { pageView, clickEvent, errorEvent, ACTIONS } from '../../util/analytics';
import {
  setControllerNamespace,
  resetController,
  clearControllerDisconnect,
} from '@/features/controller/controllerSlice';
import { injectSocketIoScript, loadSocketIo } from '@/util/socket-io';
import { LOCAL_SESSION, connectDirectFromUrl, type DirectSocket } from '@/util/direct-sync';
import { useIsDesktopPage } from '@/util/desktop-page';

export interface ControllerSocket {
  emit: (event: string, payload: unknown) => void;
  on: (event: string, cb: (data: SocketMessage) => void) => void;
  disconnect?: () => void;
}

// How long to wait for the desktop to answer a PIN. A desktop whose own
// socket never opened (it can show a code and PIN anyway) never answers.
export const DESKTOP_ANSWER_TIMEOUT_MS = 20000;

export type HistoryWireKind = 'shabad' | 'bani' | 'ceremony';
export type HistoryWireAction = 'sync' | 'add' | 'remove' | 'clear';

export interface HistoryWireEntry {
  shabadId: number;
  verseId?: number;
  label: string;
  kind: HistoryWireKind;
}

export interface HistoryWireMessage {
  action: HistoryWireAction;
  entries?: HistoryWireEntry[];
  entry?: HistoryWireEntry;
}

export interface SocketMessage {
  type?: string;
  host?: string;
  success?: boolean;
  verseChange?: boolean;
  homeId?: number;
  highlight?: number;
  /** BaniDB-global verseId. Desktop now sends this alongside `highlight`
   *  (which is the Realm crossPlatformId) so the web client can match
   *  ceremony/bani rows against its loaded verse list. */
  verseId?: number;
  /** The verse's 1-based position in the bani / ceremony (see verse-position),
   *  which the desktop sends because its verse ids don't match ours. */
  lineCount?: number;
  id?: number | string;
  baniLength?: string;
  mangalPosition?: string;
  settings?: Record<string, unknown>;
  // history sync envelope
  action?: HistoryWireAction;
  entries?: HistoryWireEntry[];
  entry?: HistoryWireEntry;
}

export interface UseControllerSocketOptions {
  initialNamespace?: string;
  onShabad?: (id: number | string, highlight?: number, homeId?: number) => void;
  onCeremony?: (id: number | string, highlight?: number, lineCount?: number) => void;
  onBani?: (
    id: number | string,
    highlight?: number,
    baniLength?: string,
    mangalPosition?: string,
    lineCount?: number
  ) => void;
  onSettings?: (settings: Record<string, unknown>) => void;
  onHistory?: (message: HistoryWireMessage) => void;
  onDisconnect?: () => void;
}

export interface UseControllerSocketReturn {
  socket: ControllerSocket | null;
  connected: boolean;
  namespaceString: string;
  setNamespaceString: (ns: string) => void;
  loading: boolean;
  setLoading: (loading: boolean) => void;
  error: unknown;
  pinError: boolean;
  codeError: boolean;
  desktopSettings: Record<string, unknown> | null;
  controllerPin: number;
  /** The sync server is busy or unreachable; joining is being tried again. */
  retrying: boolean;
  connect: (code: string, pin: string) => void;
}

export function useControllerSocket({
  initialNamespace = '',
  onShabad,
  onCeremony,
  onBani,
  onSettings,
  onHistory,
  onDisconnect,
}: UseControllerSocketOptions): UseControllerSocketReturn {
  const dispatch = useDispatch();
  const isDesktopPage = useIsDesktopPage();
  const [connected, setConnected] = useState(false);
  const [namespaceString, setNamespaceString] = useState(initialNamespace);
  const [socket, setSocket] = useState<ControllerSocket | null>(null);
  const [controllerPin, setControllerPin] = useState(0);
  const [error, setError] = useState<unknown>(false);
  const [pinError, setPinError] = useState(false);
  const [codeError, setCodeError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [desktopSettings, setDesktopSettings] = useState<Record<string, unknown> | null>({});
  const [retrying, setRetrying] = useState(false);
  // Each join gets a number; an older one still retrying gives up when a
  // newer one starts or the page is left.
  const joinIdRef = useRef(0);

  const socketRef = useRef<ControllerSocket | null>(null);
  const rawSocketRef = useRef<ControllerSocket | null>(null);
  // The current socket's "desktop never answered" timer. It must not outlive
  // the socket or the page: cleared when either goes away.
  const noAnswerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearNoAnswerTimer = () => {
    if (noAnswerTimerRef.current !== null) clearTimeout(noAnswerTimerRef.current);
    noAnswerTimerRef.current = null;
  };
  const connectedRef = useRef(false);
  // False once the page is left (see the unmount effect below).
  const mountedRef = useRef(true);
  const handlersRef = useRef({ onShabad, onCeremony, onBani, onSettings, onHistory, onDisconnect });

  // The desktop echoes every applied change back to us. For bani/ceremony that
  // echo carries a lagging verse (its Realm-local crossPlatformId, resolved one
  // render behind), and applying it drags our highlight to the *previous* verse
  // — the "shows the previous bani verse" bug. When WE drove the change the web
  // already holds the right verse from the user's click, so ignore the desktop's
  // bani/ceremony echo for a short window after we emit — the same idea as the
  // `host === 'sttm-web'` self-echo skip, but for the desktop's round-trip.
  const lastWebNavAtRef = useRef(0);
  const ECHO_SUPPRESS_MS = 2500;

  const isPaused = useSelector(
    (state: { controller?: { isPaused?: boolean } }) => Boolean(state.controller?.isPaused)
  );
  const isPausedRef = useRef(false);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  // Socket.IO queues whatever is sent while the socket is disconnected and
  // sends it all once it reconnects, so taps made offline arrived late, all at
  // once, and jumped the projector. Drop them instead, and say so (at most
  // once every few seconds, not once per tap).
  const lastOfflineToastAtRef = useRef(0);
  const OFFLINE_TOAST_GAP_MS = 4000;

  const wrapSocket = (raw: ControllerSocket): ControllerSocket => ({
    emit: (event, payload) => {
      if (isPausedRef.current) {
        return;
      }
      if ((raw as { connected?: boolean }).connected === false) {
        if (Date.now() - lastOfflineToastAtRef.current > OFFLINE_TOAST_GAP_MS) {
          lastOfflineToastAtRef.current = Date.now();
          showToast(TEXTS.CONTROLLER_OFFLINE_TAP, 3000, 'warning');
        }
        return;
      }
      const pType = (payload as { type?: string } | undefined)?.type;
      if (pType === 'bani' || pType === 'ceremony') {
        // Remember we just drove a bani/ceremony change, so the desktop's echo
        // of it (arriving shortly) can be ignored instead of lagging our verse.
        lastWebNavAtRef.current = Date.now();
      }
      raw.emit(event, payload);
    },
    on: (event, cb) => raw.on(event, cb),
  });

  useEffect(() => {
    handlersRef.current = { onShabad, onCeremony, onBani, onSettings, onHistory, onDisconnect };
  }, [onShabad, onCeremony, onBani, onSettings, onHistory, onDisconnect]);

  useEffect(() => { connectedRef.current = connected; }, [connected]);

  useEffect(() => {
    dispatch(connected && namespaceString ? setControllerNamespace(namespaceString) : resetController());
  }, [connected, namespaceString, dispatch]);

  // Leaving the page leaves the session too, so the old socket doesn't stay
  // joined and keep firing the handlers. A join still in flight (the join
  // request, or socket.io still loading) checks `mountedRef` when it lands,
  // so it can't open a socket after this has run.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      joinIdRef.current++;
      clearNoAnswerTimer();
      dispatch(resetController());
      rawSocketRef.current?.disconnect?.();
      rawSocketRef.current = null;
    };
  }, [dispatch]);

  // Load socket.io script + page-view + before-unload prompt
  useEffect(() => {
    pageView(ROUTES.CONTROLLER);
    injectSocketIoScript();
    const alertOnExit = (e: BeforeUnloadEvent) => {
      if (connectedRef.current) {
        return (e.returnValue = TEXTS.SYNC_DISCONNECT);
      }
      return null;
    };
    window.addEventListener('beforeunload', alertOnExit);
    return () => window.removeEventListener('beforeunload', alertOnExit);
  }, []);

  // Listen for redux-driven disconnect requests (e.g. from header pill)
  const disconnectRequested = useSelector(
    (state: { controller?: { disconnectRequested?: boolean } }) =>
      Boolean(state.controller?.disconnectRequested)
  );

  useEffect(() => {
    if (!disconnectRequested) return;
    const sock = rawSocketRef.current as unknown as { close?: () => void; disconnect?: () => void } | null;
    clearNoAnswerTimer();
    sock?.disconnect?.();
    sock?.close?.();
    rawSocketRef.current = null;
    socketRef.current = null;
    setSocket(null);
    setConnected(false);
    setNamespaceString('');
    handlersRef.current.onDisconnect?.();
    dispatch(resetController());
    dispatch(clearControllerDisconnect());
  }, [disconnectRequested, dispatch]);

  const connect = async (code: string, pin: string) => {
    const joinId = ++joinIdRef.current;
    const current = () => mountedRef.current && joinId === joinIdRef.current;
    setLoading(true);
    setRetrying(false);
    let ns: string;
    let newSocket: ControllerSocket;
    if (isDesktopPage && code === LOCAL_SESSION) {
      // Local network: straight to the desktop in the link, no sync server.
      // Only on the page a desktop serves; the website always uses the server.
      let direct: DirectSocket;
      try {
        direct = await connectDirectFromUrl();
      } catch (err) {
        if (!current()) return;
        // eslint-disable-next-line no-console
        console.error('Controller local connect failed:', err);
        errorEvent({ action: ACTIONS.CONTROLLER_CONNECT_FAILED, label: 'local' });
        setError(new Error("Couldn't reach the desktop on this network"));
        setPinError(false);
        setCodeError(false);
        setConnected(false);
        setLoading(false);
        return;
      }
      if (!current()) {
        direct.disconnect();
        return;
      }
      clearNoAnswerTimer();
      rawSocketRef.current?.disconnect?.();
      ns = LOCAL_SESSION;
      newSocket = direct as unknown as ControllerSocket;
    } else {
      const result = await joinSyncSession(process.env.SYNC_API_URL ?? '', code, {
        // A busy server or a restart: keep trying for a couple of minutes.
        onRetry: () => current() && setRetrying(true),
        isCancelled: () => !current(),
      });
      if (!current() || (!result.ok && result.reason === 'cancelled')) return;
      setRetrying(false);
      if (!result.ok) {
        const invalid = result.reason === 'invalid';
        errorEvent({ action: ACTIONS.CONTROLLER_CONNECT_FAILED, label: invalid ? 'code' : 'network' });
        setError(invalid ? true : new Error('The sync server is unreachable'));
        setCodeError(invalid);
        setPinError(false);
        setConnected(false);
        setLoading(false);
        return;
      }

      ns = result.namespaceString;
      // Wait for the socket.io client; it rejects (and this shows an error)
      // rather than leaving the spinner up forever.
      let ioFactory: Awaited<ReturnType<typeof loadSocketIo>>;
      try {
        ioFactory = await loadSocketIo();
      } catch (err) {
        if (!current()) return;
        // eslint-disable-next-line no-console
        console.error('Controller connect network error:', err);
        errorEvent({ action: ACTIONS.CONTROLLER_CONNECT_FAILED, label: 'network' });
        setError(err);
        setPinError(false);
        setCodeError(false);
        setConnected(false);
        setLoading(false);
        return;
      }
      // The page was left (or another code entered) while socket.io loaded.
      if (!current()) return;
      // Never two sockets on a session from one page.
      clearNoAnswerTimer();
      rawSocketRef.current?.disconnect?.();
      newSocket = ioFactory(`${process.env.SYNC_API_URL}${ns}`, SYNC_SOCKET_OPTIONS) as unknown as ControllerSocket;
    }
    rawSocketRef.current = newSocket;
    const wrapped = wrapSocket(newSocket);
    socketRef.current = wrapped;

    // request-control should always go through (it's the join handshake, not a sync event)
    newSocket.emit('data', {
      host: 'sttm-web',
      type: 'request-control',
      pin,
    });

    // Everyone on the session hears the desktop's answer to anyone's PIN,
    // so only the first answer after this socket asked is its own.
    let awaitingAnswer = true;
    const noAnswer = setTimeout(() => {
      noAnswerTimerRef.current = null;
      if (!awaitingAnswer) return;
      awaitingAnswer = false;
      errorEvent({ action: ACTIONS.CONTROLLER_CONNECT_FAILED, label: 'no-answer' });
      setConnected(false);
      setError(true);
      setPinError(false);
      setCodeError(false);
      setLoading(false);
      newSocket.disconnect?.();
    }, DESKTOP_ANSWER_TIMEOUT_MS);
    noAnswerTimerRef.current = noAnswer;
    // Clears this socket's timer only, never a newer socket's.
    const stopNoAnswer = () => {
      clearTimeout(noAnswer);
      if (noAnswerTimerRef.current === noAnswer) noAnswerTimerRef.current = null;
    };

    // The desktop ended the session (or it timed out).
    const ended = () => {
      stopNoAnswer();
      awaitingAnswer = false;
      if (rawSocketRef.current !== newSocket) return;
      newSocket.disconnect?.();
      rawSocketRef.current = null;
      socketRef.current = null;
      setConnected(false);
      setError(false);
      setNamespaceString('');
      setSocket(null);
      setLoading(false);
      handlersRef.current.onDisconnect?.();
    };
    newSocket.on('close', ended);
    // Reconnecting after a drop or a server restart works by itself while
    // the session is open; once it has ended the server refuses the socket.
    newSocket.on('connect_error', (err) => {
      if (isSessionGone(err)) ended();
    });

    newSocket.on('data', (d) => {
      if (d.type === 'response-control') {
        if (!awaitingAnswer) return;
        awaitingAnswer = false;
        stopNoAnswer();
        if (d.success) {
          clickEvent({ action: ACTIONS.CONTROLLER_CONNECTED, label: ns });
          setConnected(true);
          setNamespaceString(ns);
          setControllerPin(parseInt(pin, 10));
          setSocket(wrapped);
          setPinError(false);
          setCodeError(false);
          setDesktopSettings(d.settings || null);
          setLoading(false);
        } else {
          errorEvent({ action: ACTIONS.CONTROLLER_CONNECT_FAILED, label: 'pin' });
          setConnected(false);
          setError(true);
          setPinError(true);
          setCodeError(false);
          setLoading(false);
          // Refused: leave the session rather than keep listening to it.
          newSocket.disconnect?.();
        }
        return;
      }

      if (d.verseChange || d.host === 'sttm-web') {
        return;
      }

      const h = handlersRef.current;
      if (d.type === 'shabad' && d.id !== undefined) {
        h.onShabad?.(d.id, d.highlight, d.homeId);
      }
      // Prefer `verseId` (BaniDB-global) over `highlight` (which the
      // desktop emits as its Realm-local crossPlatformId — that field
      // never matches anything on web).
      const sinceWebNav = Date.now() - lastWebNavAtRef.current;
      const echoSuppressed = sinceWebNav < ECHO_SUPPRESS_MS;
      // Ignore the desktop's own bani/ceremony echo for a short window after
      // we drove nav, so its lagging verse doesn't drag our highlight back.
      if (d.type === 'ceremony' && d.id !== undefined && !echoSuppressed) {
        h.onCeremony?.(d.id, d.verseId ?? d.highlight, d.lineCount);
      }
      if (d.type === 'bani' && d.id !== undefined && !echoSuppressed) {
        h.onBani?.(d.id, d.verseId ?? d.highlight, d.baniLength, d.mangalPosition, d.lineCount);
      }
      if (d.type === 'history' && d.action) {
        h.onHistory?.({
          action: d.action,
          entries: d.entries,
          entry: d.entry,
        });
      }
      if (d.type === 'settings' && d.settings) {
        // Merge instead of replace so a partial payload (or one where the
        // desktop emits NaN for fields it can't resolve) doesn't blow away
        // the rest of the settings we already had from response-control.
        setDesktopSettings((prev) => {
          const incoming = d.settings as Record<string, unknown>;
          const merged: Record<string, unknown> = { ...(prev ?? {}), ...incoming };
          const incomingFontSizes = incoming.fontSizes as Record<string, unknown> | undefined;
          if (incomingFontSizes && typeof incomingFontSizes === 'object') {
            const prevFontSizes = (prev?.fontSizes as Record<string, unknown>) ?? {};
            const mergedFontSizes: Record<string, unknown> = { ...prevFontSizes };
            Object.entries(incomingFontSizes).forEach(([key, value]) => {
              // Drop NaN — desktop occasionally emits NaN when its
              // saved-settings lookup uses a key not in the schema.
              if (typeof value === 'number' && Number.isNaN(value)) return;
              mergedFontSizes[key] = value;
            });
            merged.fontSizes = mergedFontSizes;
          }
          return merged;
        });
        h.onSettings?.(d.settings);
      }
    });
  };

  return {
    socket,
    connected,
    namespaceString,
    setNamespaceString,
    loading,
    setLoading,
    error,
    pinError,
    codeError,
    desktopSettings,
    controllerPin,
    retrying,
    connect,
  };
}
