import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { clickEvent, ACTIONS } from '@/util/analytics';
import {
  requestControllerDisconnect,
  setControllerPaused,
} from '@/features/controller/controllerSlice';
import { PresentingChip } from './PresentingChip';

interface BaniControllerPlayerProps {
  namespaceString?: string;
  onStop?: () => void;
}

export const BaniControllerPlayer: React.FC<BaniControllerPlayerProps> = ({
  namespaceString,
  onStop,
}) => {
  const dispatch = useDispatch();
  const isPaused = useSelector(
    (state: { controller?: { isPaused?: boolean } }) => Boolean(state.controller?.isPaused)
  );

  const displayCode = namespaceString || '—';

  const handleTogglePause = () => {
    const next = !isPaused;
    dispatch(setControllerPaused(next));
    clickEvent({
      action: ACTIONS.TOP_NAV_CLICKED,
      label: `bani_controller_${next ? 'paused' : 'resumed'}:${displayCode}`,
    });
  };

  const handleStop = () => {
    clickEvent({
      action: ACTIONS.TOP_NAV_CLICKED,
      label: `bani_controller_stopped:${displayCode}`,
    });
    dispatch(requestControllerDisconnect());
    onStop?.();
  };

  return (
    <PresentingChip
      label="Bani Controller"
      preposition="Presenting to"
      namespaceString={namespaceString}
      isPaused={isPaused}
      onTogglePause={handleTogglePause}
      onStop={handleStop}
    />
  );
};
