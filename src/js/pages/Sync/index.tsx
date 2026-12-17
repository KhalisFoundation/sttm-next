import React, { useState, useRef, useEffect } from 'react';
import cx from 'classnames';
import { PrimaryButton, Box, Icon, useIsMobile } from '@khalisfoundation/sikhi-ui';
import { TEXTS, LOCAL_STORAGE_KEY_FOR_SYNC_CODE } from '../../constants';
import Viewer from './Viewer';
import { viewerData } from './viewer-data';
import { saveToLocalStorage, getStringFromLocalStorage } from '@/util';
import { clickEvent, errorEvent, ACTIONS } from '@/util/analytics';
import { useDispatch, useSelector } from 'react-redux';
import { setFullScreenMode } from '../../features/actions';
import {
  setSyncNamespace,
  resetSync,
  clearSyncDisconnect,
} from '@/features/sync/syncSlice';
import BaaniPageLayout from '@/components/BaaniPageLayout';
import { SyncConnectLayout } from '@/components/SyncConnectLayout';
import { SyncCodeInput } from '@/components/SyncCodeInput';
import { isValidSyncCode } from '@/util/sync-code';
import { joinSyncSession, SYNC_SOCKET_OPTIONS, isSessionGone } from '@/util/sync-join';
import { injectSocketIoScript, loadSocketIo, type SocketIoFactory, type SyncSocket } from '@/util/socket-io';
import {
  LOCAL_SESSION,
  connectDirectFromUrl,
  directAddressFromUrl,
  normalizeDesktopName,
  setLocalNameInUrl,
} from '@/util/direct-sync';
import { LocalNameInput, LocalNameToggle } from '@/components/LocalNameInput';
import { ROUTES } from '@/routes';

interface SyncFormProps {
  onSubmit: (code: string) => void;
  error: unknown;
  // The server is busy or unreachable; trying again.
  retrying?: boolean;
  getCode: () => string;
}

const SyncForm: React.FC<SyncFormProps> = ({ onSubmit, error, retrying, getCode }) => {
  const [code, setCode] = useState('');
  // Connecting by the desktop's local name (same Wi-Fi) instead of the online code.
  const [byName, setByName] = useState(false);
  const [name, setName] = useState('');
  const localName = normalizeDesktopName(name);
  const isValid = byName ? !!localName : isValidSyncCode(code);
  const isMobile = useIsMobile();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    if (byName && localName) {
      setLocalNameInUrl(localName);
      onSubmit(LOCAL_SESSION);
      return;
    }
    onSubmit(`${code.slice(0, 3)}-${code.slice(3)}`);
  };

  return (
    <SyncConnectLayout
      activeTab="sync"
      title={TEXTS.SYNC_TITLE}
      subtitle={TEXTS.SYNC_SUBTITLE}
      description={TEXTS.SYNC_DESCRIPTION}
    >
      <form className="sync-form" onSubmit={handleSubmit}>
        <Box
          variant="warm"
          className={cx('sync-form__otp-box', { 'sync-form__otp-box--reconnect': !!getCode() })}
        >
          {byName ? (
            <LocalNameInput value={name} onChange={setName} aria-label="Desktop's local name" />
          ) : (
            <SyncCodeInput value={code} onChange={setCode} aria-label="Sync code" />
          )}
          {!byName && getCode() ? (
            <PrimaryButton
              variant="link"
              size="sm"
              className="sync-form__reconnect-btn"
              onClick={() => { clickEvent({ action: ACTIONS.SYNC_RECONNECT_CLICKED, label: getCode() }); onSubmit(getCode()); }}
            >
              Reconnect to {getCode()}
            </PrimaryButton>
          ) : ''}
        </Box>
        {retrying ? (
          <p className="sync-form-error">{TEXTS.SYNC_RETRYING}</p>
        ) : (
          !!error && <p className="sync-form-error">{error === 'ended' ? TEXTS.SYNC_ENDED : TEXTS.SYNC_ERROR}</p>
        )}
        <PrimaryButton
          className="sync-form__connect-btn"
          type="submit"
          shape="rounded-lg"
          disabled={!isValid}
          size={isMobile ? "base" : "lg"}
          leftIcon={<Icon name="cast" className={isMobile ? 'sui-icon--sm' : 'sui-icon--base'} />}
        >
          Connect
        </PrimaryButton>
        <LocalNameToggle byName={byName} onToggle={() => setByName(!byName)} />
      </form>
      <PrimaryButton
        variant="link"
        className="sync-form__instructions-link"
        onClick={() => {
          clickEvent({ action: ACTIONS.SYNC_INSTRUCTIONS_CLICKED });
          window.open('https://support.khalisfoundation.org/support/solutions', '_blank');
        }}
      >
        Click here to read step by step Instructions
      </PrimaryButton>
    </SyncConnectLayout>
  );
};

// Sync codes look like `ABC-DEF` (the dash is optional in the URL).
const SYNC_CODE_REGEX = /^([A-Za-z0-9]{3})-?([A-Za-z0-9]{3})$/;

/** Normalizes a code from the URL to `ABC-DEF`, or returns '' if invalid. */
const normalizeSyncCode = (raw?: string): string => {
  const match = SYNC_CODE_REGEX.exec(decodeURIComponent(raw || '').trim());
  return match ? `${match[1]}-${match[2]}`.toUpperCase() : '';
};

interface SyncProps {
  /** Code from `/sync/[code]`; when valid, connects without showing the form. */
  initialCode?: string;
}

const Sync: React.FC<SyncProps> = ({ initialCode }) => {
  const dispatch = useDispatch();
  const fullScreenMode = useSelector((state: { fullScreenMode: boolean }) => state.fullScreenMode);
  const syncDisconnectRequested = useSelector(
    (state: { sync?: { disconnectRequested?: boolean } }) =>
      Boolean(state.sync?.disconnectRequested),
  );
  const syncPaused = useSelector(
    (state: { sync?: { isPaused?: boolean } }) => Boolean(state.sync?.isPaused),
  );

  const [connected, setConnected] = useState(false);
  const [namespaceString, setNamespaceString] = useState('');
  const [error, setError] = useState<unknown>(null);
  // True while the code from `/sync/[code]` is still being joined, so the URL
  // isn't rewritten to `/sync` before that attempt finishes.
  const [autoConnecting, setAutoConnecting] = useState(
    () => Boolean(normalizeSyncCode(initialCode)) || Boolean(directAddressFromUrl()),
  );
  const [data, setData] = useState<Record<string, unknown>>({});
  const [retrying, setRetrying] = useState(false);
  // Each join gets a number; an older one still retrying gives up when a
  // newer one starts or the page is left.
  const joinIdRef = useRef(0);

  const mountedRef = useRef(false);
  const socketRef = useRef<SyncSocket | null>(null);
  const connectedRef = useRef(false);
  // Mirrors `syncPaused` so the socket callback can read it without
  // re-subscribing every time the user toggles pause.
  const pausedRef = useRef(false);
  // Holds the most-recent socket payload that arrived while paused so we can
  // flush it to the viewer the moment the user resumes.
  const pendingDataRef = useRef<Record<string, unknown> | null>(null);

  useEffect(() => { connectedRef.current = connected; }, [connected]);
  useEffect(() => {
    pausedRef.current = syncPaused;
    // On resume, flush any data that arrived while paused so the viewer
    // catches up to the latest payload immediately.
    if (!syncPaused && pendingDataRef.current) {
      safeSet(setData, pendingDataRef.current);
      pendingDataRef.current = null;
    }
  }, [syncPaused]);

  const safeSet = <T,>(setter: (v: T) => void, value: T) => {
    if (mountedRef.current) setter(value);
  };

  // Leaves the session: the server stops counting this viewer, and no old
  // socket keeps updating the page.
  const closeSocket = () => {
    socketRef.current?.disconnect?.();
    socketRef.current = null;
  };

  useEffect(() => {
    mountedRef.current = true;
    // Start loading the socket.io client now, so it's usually there by the
    // time someone presses Connect (handleSubmit waits for it either way).
    injectSocketIoScript();

    // Auto-connect when the code came from the URL.
    // A local network link (`/sync#lan=…`) connects straight to the desktop.
    const autoCode = directAddressFromUrl() ? LOCAL_SESSION : normalizeSyncCode(initialCode);
    if (autoCode) handleSubmit(autoCode);

    const alertOnExit = (e: BeforeUnloadEvent) => {
      if (connectedRef.current) {
        return (e.returnValue = TEXTS.SYNC_DISCONNECT);
      }
      return null;
    };
    window.addEventListener('beforeunload', alertOnExit);

    return () => {
      mountedRef.current = false;
      // A join still retrying gives up, and nothing on this page can use the
      // socket once it's left.
      joinIdRef.current++;
      window.removeEventListener('beforeunload', alertOnExit);
      closeSocket();
    };
  }, []);


  const stopSync = () => {
    clickEvent({ action: ACTIONS.SYNC_EXITED });
    closeSocket();
    setConnected(false);
    setNamespaceString('');
    pendingDataRef.current = null;
    dispatch(setFullScreenMode(false));
    dispatch(resetSync());
  };

  // Honor stop requests fired from the global SyncPlayer in the header.
  useEffect(() => {
    if (syncDisconnectRequested) {
      stopSync();
      dispatch(clearSyncDisconnect());
    }
  }, [syncDisconnectRequested]);

  // Keep the global sync state in sync with the local page state so the
  // header chip shows the current namespace whenever a session is active.
  useEffect(() => {
    if (connected && namespaceString) {
      dispatch(setSyncNamespace(namespaceString));
    } else {
      dispatch(resetSync());
    }
  }, [connected, namespaceString, dispatch]);

  // Always clear the global sync state on unmount so we never leave a stale
  // chip in the header after navigating away.
  useEffect(() => {
    return () => {
      dispatch(resetSync());
    };
  }, [dispatch]);

  const getPrevCode = () => getStringFromLocalStorage(LOCAL_STORAGE_KEY_FOR_SYNC_CODE) || '';

  // Shows what the desktop sends, and notices when the session ends.
  const watchSocket = (socket: SyncSocket) => {
      socket.on('data', (d: unknown) => {
        const message = (d as Record<string, unknown>) || {};
        if (pausedRef.current) {
          // Hold the latest payload until the user resumes.
          pendingDataRef.current =
            viewerData(pendingDataRef.current ?? {}, message) ?? pendingDataRef.current;
          return;
        }
        safeSet(setData, (shown: Record<string, unknown>) => viewerData(shown, message) ?? shown);
      });
      // The desktop ended the session (or it timed out).
      const ended = () => {
        if (socket !== socketRef.current) return;
        closeSocket();
        safeSet(setConnected, false);
        safeSet(setData, {});
        safeSet(setError, 'ended');
        safeSet(setNamespaceString, '');
      };
      socket.on('close', ended);
      // Reconnecting after a drop or a server restart works by itself while
      // the session is open; once it has ended the server refuses the socket.
      socket.on('connect_error', (err: unknown) => {
        if (isSessionGone(err)) ended();
      });
  };

  const handleSubmit = async (code: string) => {
    clickEvent({ action: ACTIONS.SYNC_CONNECT_ATTEMPT, label: code });
    const joinId = ++joinIdRef.current;
    const current = () => mountedRef.current && joinId === joinIdRef.current;
    safeSet(setError, null);
    safeSet(setRetrying, false);

    if (code === LOCAL_SESSION) {
      const direct = await connectDirectFromUrl().catch((err) => {
        // eslint-disable-next-line no-console
        console.error('Sync local connect failed:', err);
        return undefined;
      });
      if (!current()) {
        direct?.disconnect();
        return;
      }
      setAutoConnecting(false);
      if (!direct) {
        errorEvent({ action: ACTIONS.SYNC_CONNECT_FAILED, label: LOCAL_SESSION });
        setError('unavailable');
        setData({});
        setConnected(false);
        return;
      }
      clickEvent({ action: ACTIONS.SYNC_CONNECTED, label: LOCAL_SESSION });
      setConnected(true);
      setNamespaceString(LOCAL_SESSION);
      closeSocket();
      socketRef.current = direct as unknown as SyncSocket;
      watchSocket(direct as unknown as SyncSocket);
      return;
    }

    const result = await joinSyncSession(process.env.SYNC_API_URL ?? '', code, {
      // A busy server (a whole hall joining at once) or a restart: keep
      // trying for a couple of minutes instead of asking people to.
      onRetry: () => current() && setRetrying(true),
      isCancelled: () => !current(),
    });
    if (!current() || (!result.ok && result.reason === 'cancelled')) return;
    setRetrying(false);
    // Only "connected" once there is a socket: wait for the client script.
    let io: SocketIoFactory | undefined;
    if (result.ok) io = await loadSocketIo().catch(() => undefined);
    if (!current()) return;
    setAutoConnecting(false);

    if (!result.ok || io === undefined) {
      errorEvent({ action: ACTIONS.SYNC_CONNECT_FAILED, label: code });
      setError(result.ok ? 'unavailable' : result.reason);
      // Not the error answer itself: a later code that connects would show
      // it as the viewer's data (or crash, if it had no data).
      setData({});
      setConnected(false);
      return;
    }

    const ns = result.namespaceString;
    clickEvent({ action: ACTIONS.SYNC_CONNECTED, label: ns });
    setConnected(true);
    setNamespaceString(ns);
    saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_SYNC_CODE, code);

    closeSocket();
    const socket = io(`${process.env.SYNC_API_URL}${ns}`, SYNC_SOCKET_OPTIONS);
    socketRef.current = socket;

    watchSocket(socket);
  };

  // Whenever the code form is showing, keep the URL at plain `/sync` so a
  // refresh after stopping (or a failed auto-connect) doesn't rejoin the code.
  // replaceState (not router.replace) avoids remounting and losing the error.
  useEffect(() => {
    if (!connected && !autoConnecting && window.location.pathname !== ROUTES.SYNC) {
      window.history.replaceState(window.history.state, '', ROUTES.SYNC);
    }
  }, [connected, autoConnecting]);

  return connected ? (
    <BaaniPageLayout showMeta={false}>
      <div className="sync-viewer">
        {/*
          Fullscreen toggle is hidden for now — the sync flow lands the
          reader directly into the shabad view and the extra control was
          adding noise without a clear product owner. Keeping the wiring
          (fullScreenMode state, fullScreenView handler, Viewer prop)
          intact so re-enabling is a single uncomment.

          <div className="sync-fullscreen-toggle">
            <span>Full screen</span>
            <input
              type="checkbox"
              id="fullscreen-control"
              className="toggle-checkbox"
              checked={fullScreenMode}
              onChange={fullScreenView}
            />
            <label className="toggle-label" htmlFor="fullscreen-control"></label>
          </div>
        */}
        <Viewer showFullScreen={fullScreenMode} data={data} />
      </div>
    </BaaniPageLayout>
  ) : (
    <SyncForm onSubmit={handleSubmit} error={error} retrying={retrying} getCode={getPrevCode} />
  );
};

export default Sync;
