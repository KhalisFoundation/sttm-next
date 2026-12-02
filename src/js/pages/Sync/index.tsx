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
import { injectSocketIoScript, loadSocketIo, type SyncSocket } from '@/util/socket-io';
import { ROUTES } from '@/routes';

interface SyncFormProps {
  onSubmit: (code: string) => void;
  error: unknown;
  getCode: () => string;
}

const SyncForm: React.FC<SyncFormProps> = ({ onSubmit, error, getCode }) => {
  const [code, setCode] = useState('');
  const isValid = isValidSyncCode(code);
  const isMobile = useIsMobile();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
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
          <SyncCodeInput value={code} onChange={setCode} aria-label="Sync code" />
          {getCode() ? (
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
        {!!error && <p className="sync-form-error">{TEXTS.SYNC_ERROR}</p>}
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
export const normalizeSyncCode = (raw?: string): string => {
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
  const [autoConnecting, setAutoConnecting] = useState(() => Boolean(normalizeSyncCode(initialCode)));
  const [data, setData] = useState<Record<string, unknown>>({});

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
    const autoCode = normalizeSyncCode(initialCode);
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

  const handleSubmit = (code: string) => {
    clickEvent({ action: ACTIONS.SYNC_CONNECT_ATTEMPT, label: code });
    fetch(`${process.env.SYNC_API_URL}sync/join/${code}`)
      .then(r => r.json())
      .then(async ({ data: respData, error: respError }) => {
        if (respError || respData === undefined) {
          errorEvent({ action: ACTIONS.SYNC_CONNECT_FAILED, label: code });
          safeSet(setError, respError);
          // Not the error answer itself: a later code that connects would
          // show it as the viewer's data (or crash, if it had no data).
          safeSet(setData, {});
          safeSet(setConnected, false);
          return;
        }
        const { namespaceString: ns } = respData;
        // Only "connected" once there is a socket: wait for the client script.
        const io = await loadSocketIo();
        if (!mountedRef.current) return;
        closeSocket();
        const socket = io(`${process.env.SYNC_API_URL}${ns}`);
        socketRef.current = socket;
        clickEvent({ action: ACTIONS.SYNC_CONNECTED, label: ns });
        safeSet(setConnected, true);
        safeSet(setNamespaceString, ns);
        saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_SYNC_CODE, code);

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
        socket.on('close', () => {
          // The desktop ended the session; the server disconnects us.
          socketRef.current = null;
          safeSet(setConnected, false);
          safeSet(setData, {});
          safeSet(setError, null);
          safeSet(setNamespaceString, '');
        });
      })
      .catch((err: unknown) => {
        errorEvent({ action: ACTIONS.SYNC_CONNECT_FAILED, label: code });
        safeSet(setError, err);
        safeSet(setData, {});
        safeSet(setConnected, false);
      })
      .finally(() => safeSet(setAutoConnecting, false));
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
    <SyncForm onSubmit={handleSubmit} error={error} getCode={getPrevCode} />
  );
};

export default Sync;
