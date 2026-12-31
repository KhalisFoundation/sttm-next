import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { clickEvent, ACTIONS } from '@/util/analytics';
import {
  requestSyncDisconnect,
  setSyncPaused,
} from '@/features/sync/syncSlice';
import { PresentingChip } from './PresentingChip';

interface SyncPlayerProps {
  namespaceString?: string;
  onStop?: () => void;
}

export const SyncPlayer: React.FC<SyncPlayerProps> = ({ namespaceString, onStop }) => {
  const dispatch = useDispatch();
  const isPaused = useSelector(
    (state: { sync?: { isPaused?: boolean } }) => Boolean(state.sync?.isPaused),
  );
  const displayCode = namespaceString || '—';

  const handleTogglePause = () => {
    const next = !isPaused;
    dispatch(setSyncPaused(next));
    clickEvent({
      action: ACTIONS.TOP_NAV_CLICKED,
      label: `sangat_sync_${next ? 'paused' : 'resumed'}:${displayCode}`,
    });
  };

  const handleStop = () => {
    clickEvent({ action: ACTIONS.SYNC_EXITED, label: displayCode });
    dispatch(requestSyncDisconnect());
    onStop?.();
  };

  return (
    <PresentingChip
      label="Sangat Sync"
      preposition="Connected to"
      namespaceString={namespaceString}
      isPaused={isPaused}
      onTogglePause={handleTogglePause}
      onStop={handleStop}
    />
  );
};
