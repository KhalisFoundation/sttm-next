import React, { useState, useRef, useEffect } from 'react';
import { OtpInput, PrimaryButton, Box, Icon, useIsMobile } from '@sikhi-ui/core';
import { TEXTS, LOCAL_STORAGE_KEY_FOR_SYNC_CODE } from '../../constants';
import Viewer from './Viewer';
import { saveToLocalStorage, getStringFromLocalStorage } from '@/util';
import { clickEvent, ACTIONS, trackFlowStep } from '@/util/analytics';
import { useDispatch, useSelector } from 'react-redux';
import { setFullScreenMode } from '../../features/actions';
import {
  setSyncNamespace,
  resetSync,
  clearSyncDisconnect,
} from '@/features/sync/syncSlice';
import BaaniPageLayout from '@/components/BaaniPageLayout';
import { SyncConnectLayout } from '@/components/SyncConnectLayout';

interface SyncFormProps {
  onSubmit: (code: string) => void;
  error: unknown;
  getCode: () => string;
}

const SyncForm: React.FC<SyncFormProps> = ({ onSubmit, error, getCode }) => {
  const [code, setCode] = useState('');
  const isValid = code.length === 6;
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
        <Box variant="warm" className="sync-form__otp-box">
          <p className="sync-form__otp-label">
            Enter your 6 digit code{' '}
            <a
              className="sync-form__otp-label-hint"
              href="https://support.khalisfoundation.org/support/solutions"
              target="_blank"
              rel="noopener noreferrer"
            >
              (Where to find it?)
            </a>
          </p>
          <OtpInput
            groups={[3, 3]}
            separator=""
            type="alphanumeric"
            size={isMobile ? 'sm' : 'lg'}
            value={code}
            onChange={(v) => setCode(v.toUpperCase())}
            aria-label="Sync code"
            autoFocus
          />
          {getCode() ? (
            <PrimaryButton
              variant="link"
              size="sm"
              className="sync-form__reconnect-btn"
              onClick={() => { clickEvent({ action: ACTIONS.SYNC_RECONNECT_CLICKED }); onSubmit(getCode()); }}
            >
              Reconnect to {getCode()}
            </PrimaryButton>
          ) : ''}
        </Box>
        {error && <p className="sync-form-error">{TEXTS.SYNC_ERROR}</p>}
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

const Sync: React.FC = () => {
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
  const [data, setData] = useState<Record<string, unknown>>({});

  const mountedRef = useRef(false);
  const socketRef = useRef<unknown>(null);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncPaused]);

  const safeSet = <T,>(setter: (v: T) => void, value: T) => {
    if (mountedRef.current) setter(value);
  };

  useEffect(() => {
    mountedRef.current = true;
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

    return () => {
      mountedRef.current = false;
      window.removeEventListener('beforeunload', alertOnExit);
    };
  }, []);

  const fullScreenView = (event: React.ChangeEvent<HTMLInputElement>) => {
    clickEvent({ action: ACTIONS.SYNC_FULLSCREEN_TOGGLED, label: event.currentTarget.checked ? 'on' : 'off' });
    dispatch(setFullScreenMode(event.currentTarget.checked));
  };

  const stopSync = () => {
    clickEvent({ action: ACTIONS.SYNC_EXITED });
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    // Sync funnel step 1. Don't send the raw sync code.
    trackFlowStep('sync', 1, 'sync_connect_attempt');
    fetch(`${process.env.SYNC_API_URL}sync/join/${code}`)
      .then(r => r.json())
      .then(({ data: respData, error: respError }) => {
        if (respError || respData === undefined) {
          trackFlowStep('sync', 2, 'sync_connect_failed', { reason: 'code' });
          safeSet(setError, respError);
          safeSet(setData, respData);
          safeSet(setConnected, false);
        } else {
          const { namespaceString: ns } = respData;
          // Sync funnel step 2: connected.
          trackFlowStep('sync', 2, 'sync_connected');
          safeSet(setConnected, true);
          safeSet(setNamespaceString, ns);

          saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_SYNC_CODE, code);

          const io = (window as unknown as { io?: (url: string) => { on: (event: string, cb: (d: unknown) => void) => void } }).io;
          if (io !== undefined) {
            const socket = io(`${process.env.SYNC_API_URL}${ns}`);
            socketRef.current = socket;

            socket.on('data', (d: unknown) => {
              const payload = (d as Record<string, unknown>) || {};
              if (pausedRef.current) {
                // Hold the latest payload until the user resumes.
                pendingDataRef.current = payload;
                return;
              }
              safeSet(setData, payload);
            });
            socket.on('close', () => {
              safeSet(setConnected, false);
              safeSet(setData, {});
              safeSet(setError, null);
              safeSet(setNamespaceString, '');
            });
          }
        }
      })
      .catch((err: unknown) => {
        trackFlowStep('sync', 2, 'sync_connect_failed', { reason: 'network' });
        safeSet(setError, err);
        safeSet(setData, {});
        safeSet(setConnected, false);
      });
  };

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
