import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { TEXTS } from '../../constants';
import { ROUTES } from '@/routes';
import { pageView, useFlow, ACTIONS } from '../../util/analytics';
import {
  setControllerNamespace,
  resetController,
  clearControllerDisconnect,
} from '@/features/controller/controllerSlice';

export interface ControllerSocket {
  emit: (event: string, payload: unknown) => void;
  on: (event: string, cb: (data: SocketMessage) => void) => void;
}

interface SocketWindow {
  io?: (url: string) => ControllerSocket;
}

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
  id?: number | string;
  baniLength?: string;
  mangalPosition?: string;
  settings?: Record<string, unknown>;
  // history sync envelope
  action?: HistoryWireAction;
  entries?: HistoryWireEntry[];
  entry?: HistoryWireEntry;
}

interface JoinResponse {
  data?: { namespaceString?: string };
  error?: unknown;
}

export interface UseControllerSocketOptions {
  initialNamespace?: string;
  onShabad?: (id: number | string, highlight?: number, homeId?: number) => void;
  onCeremony?: (id: number | string, highlight?: number) => void;
  onBani?: (
    id: number | string,
    highlight?: number,
    baniLength?: string,
    mangalPosition?: string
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
  const [connected, setConnected] = useState(false);
  const [namespaceString, setNamespaceString] = useState(initialNamespace);
  const [socket, setSocket] = useState<ControllerSocket | null>(null);
  const [controllerPin, setControllerPin] = useState(0);
  const [error, setError] = useState<unknown>(false);
  const [pinError, setPinError] = useState(false);
  const [codeError, setCodeError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [desktopSettings, setDesktopSettings] = useState<Record<string, unknown> | null>({});

  // Connect funnel: attempt -> connected/failed share a flow_id (+ duration_ms
  // on the terminal event). The pairing code and namespace are session ids —
  // never sent; failures carry a typed reason (code|pin|network) instead.
  const flow = useFlow('controller_connect');

  const socketRef = useRef<ControllerSocket | null>(null);
  const rawSocketRef = useRef<ControllerSocket | null>(null);
  const connectedRef = useRef(false);
  const handlersRef = useRef({ onShabad, onCeremony, onBani, onSettings, onHistory, onDisconnect });

  const isPaused = useSelector(
    (state: { controller?: { isPaused?: boolean } }) => Boolean(state.controller?.isPaused)
  );
  const isPausedRef = useRef(false);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const wrapSocket = (raw: ControllerSocket): ControllerSocket => ({
    emit: (event, payload) => {
      if (isPausedRef.current) return;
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

  useEffect(() => () => { dispatch(resetController()); }, [dispatch]);

  // Load socket.io script + page-view + before-unload prompt
  useEffect(() => {
    pageView(ROUTES.CONTROLLER);
    const src = `${process.env.SYNC_API_URL}socket.io/socket.io.js`;
    if (document.querySelector(`script[src="${src}"]`) === null) {
      const script = document.createElement('script');
      script.src = src;
      document.body.appendChild(script);
    }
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

  const connect = (code: string, pin: string) => {
    setLoading(true);
    flow.start();
    flow.track(ACTIONS.CONTROLLER_CONNECT_ATTEMPT, {});
    fetch(`${process.env.SYNC_API_URL}sync/join/${code}`)
      .then((r) => r.json())
      .then(({ data, error: err }: JoinResponse) => {
        if (err || data === undefined) {
          flow.end(ACTIONS.CONTROLLER_CONNECT_FAILED, { reason: 'code' });
          setError(err);
          setCodeError(true);
          setPinError(false);
          setConnected(false);
          setLoading(false);
          return;
        }

        const ns = data.namespaceString;
        const ioFactory = (window as unknown as SocketWindow).io;
        if (!ns || typeof ioFactory !== 'function') return;

        const newSocket = ioFactory(`${process.env.SYNC_API_URL}${ns}`);
        rawSocketRef.current = newSocket;
        const wrapped = wrapSocket(newSocket);
        socketRef.current = wrapped;

        // request-control should always go through (it's the join handshake, not a sync event)
        newSocket.emit('data', {
          host: 'sttm-web',
          type: 'request-control',
          pin,
        });

        newSocket.on('close', () => {
          setConnected(false);
          setError(false);
          setNamespaceString('');
          setSocket(null);
          handlersRef.current.onDisconnect?.();
        });

        newSocket.on('data', (d) => {
          if (d.type === 'response-control') {
            if (d.success) {
              flow.end(ACTIONS.CONTROLLER_CONNECTED, {});
              setConnected(true);
              setNamespaceString(ns);
              setControllerPin(parseInt(pin, 10));
              setSocket(wrapped);
              setPinError(false);
              setCodeError(false);
              setDesktopSettings(d.settings || null);
              setLoading(false);
            } else {
              flow.end(ACTIONS.CONTROLLER_CONNECT_FAILED, { reason: 'pin' });
              setConnected(false);
              setError(true);
              setPinError(true);
              setCodeError(false);
              setLoading(false);
            }
            return;
          }

          if (d.verseChange || d.host === 'sttm-web') return;

          const h = handlersRef.current;
          if (d.type === 'shabad' && d.id !== undefined) h.onShabad?.(d.id, d.highlight, d.homeId);
          // Prefer `verseId` (BaniDB-global) over `highlight` (which the
          // desktop emits as its Realm-local crossPlatformId — that field
          // never matches anything on web).
          if (d.type === 'ceremony' && d.id !== undefined)
            h.onCeremony?.(d.id, d.verseId ?? d.highlight);
          if (d.type === 'bani' && d.id !== undefined)
            h.onBani?.(d.id, d.verseId ?? d.highlight, d.baniLength, d.mangalPosition);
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
      })
      .catch((err: unknown) => {
        flow.end(ACTIONS.CONTROLLER_CONNECT_FAILED, { reason: 'network' });
        setError(err);
        setPinError(false);
        setCodeError(false);
        setConnected(false);
        setLoading(false);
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
    connect,
  };
}
