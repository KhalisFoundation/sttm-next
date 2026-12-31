import React from 'react';
import { Box, Icon, PrimaryButton } from '@khalisfoundation/sikhi-ui';

interface PresentingChipProps {
  /** Bold prefix label, e.g. "Bani Controller" or "Sangat Sync". */
  label: string;
  /** Verb between the label and the code, e.g. "Presenting to" / "Connected to". */
  preposition: string;
  /** The session code; falls back to an em-dash when missing. */
  namespaceString?: string;
  /**
   * Toggle handler for the pause/resume button. When omitted, the button
   * is not rendered (e.g. sync doesn't support pause).
   */
  onTogglePause?: () => void;
  /** Pause state — flips the icon between pause-solid and play-solid. */
  isPaused?: boolean;
  /** Handler for the stop button. When omitted, the button is not rendered. */
  onStop?: () => void;
}

export const PresentingChip: React.FC<PresentingChipProps> = ({
  label,
  preposition,
  namespaceString,
  onTogglePause,
  isPaused,
  onStop,
}) => {
  const displayCode = namespaceString || '—';
  return (
    <Box variant="cool" className="bani-controller-player">
      <div className="bani-controller-player__text">
        <span className="bani-controller-player__title-strong bani-controller-player__title-label">
          {label}:
        </span>{' '}
        {preposition}{' '}
        <span className="bani-controller-player__title-strong">{displayCode}</span>
      </div>
      <div className="bani-controller-player__controls">
        {onTogglePause && (
          <PrimaryButton
            variant="link"
            shape="circle"
            mode="icon"
            size="xs"
            aria-label={isPaused ? 'Resume' : 'Pause'}
            className="bani-controller-player__icon-pause"
            onClick={onTogglePause}
          >
            <Icon name={isPaused ? 'play-solid' : 'pause-solid'} className="sui-icon--base" />
          </PrimaryButton>
        )}
        {onStop && (
          <PrimaryButton
            variant="link"
            shape="circle"
            mode="icon"
            size="xs"
            aria-label="Stop"
            className="bani-controller-player__icon-stop"
            onClick={onStop}
          >
            <Icon name="stop-solid" className="sui-icon--base" />
          </PrimaryButton>
        )}
      </div>
    </Box>
  );
};
