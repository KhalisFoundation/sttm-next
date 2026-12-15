import React from 'react';
import { OtpInput, PrimaryButton, useIsMobile } from '@khalisfoundation/sikhi-ui';

interface LocalNameInputProps {
  /** The name typed so far. */
  value: string;
  onChange: (name: string) => void;
  'aria-label': string;
}

/**
 * The desktop's four-character local name (shown on its Sync screen), for
 * connecting over the same Wi-Fi without a QR code or the sync server.
 */
export const LocalNameInput: React.FC<LocalNameInputProps> = ({ value, onChange, 'aria-label': ariaLabel }) => {
  const isMobile = useIsMobile();
  return (
    <>
      <p className="sync-form__otp-label">Enter the desktop&apos;s local name</p>
      <OtpInput
        length={4}
        type="alphanumeric"
        placeholder="-"
        size={isMobile ? 'sm' : 'lg'}
        value={value}
        onChange={(v) => onChange(v.toLowerCase())}
        aria-label={ariaLabel}
        autoFocus
      />
      <p className="sync-form__code-hint">It&apos;s on the desktop&apos;s Sync screen, e.g. k7p2</p>
    </>
  );
};

interface LocalNameToggleProps {
  byName: boolean;
  onToggle: () => void;
}

/** Switches a connect form between the online code and the desktop's local name. */
export const LocalNameToggle: React.FC<LocalNameToggleProps> = ({ byName, onToggle }) => (
  <PrimaryButton type="button" variant="link" size="sm" className="sync-form__local-toggle" onClick={onToggle}>
    {byName ? 'Use the sync code instead' : 'Same Wi-Fi as the desktop? Use its local name'}
  </PrimaryButton>
);
