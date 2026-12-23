import React from 'react';
import cx from 'classnames';
import { OtpInput, PrimaryButton, Box, Icon, useIsMobile } from '@khalisfoundation/sikhi-ui';

import { TEXTS } from '../../constants';
import { clickEvent, ACTIONS } from '../../util/analytics';
import { SyncConnectLayout } from '@/components/SyncConnectLayout';
import { SyncCodeInput } from '@/components/SyncCodeInput';
import { isValidSyncCode } from '@/util/sync-code';
import { LOCAL_SESSION, directAddressFromUrl } from '@/util/direct-sync';
import { useIsDesktopPage } from '@/util/desktop-page';

export interface ControllerConnectFormProps {
  namespaceString: string;
  errorMessage?: string;
  codeError?: boolean;
  pinError?: boolean;
  onCodeChange: (code: string) => void;
  onSubmit: (code: string, pin: string, e?: React.FormEvent) => void;
}

const ControllerConnectForm: React.FC<ControllerConnectFormProps> = ({
  namespaceString,
  errorMessage,
  codeError,
  pinError,
  onCodeChange,
  onSubmit,
}) => {
  // The desktop's own pages are often opened with no internet: no link to the support site.
  const isDesktopPage = useIsDesktopPage();
  // On the page a desktop serves, the address carries that desktop: no code
  // to enter, just its local PIN. The website always asks for a code.
  const [direct] = React.useState(() => isDesktopPage && Boolean(directAddressFromUrl()));
  const [code, setCode] = React.useState(namespaceString?.replace('-', '') || '');
  const [pin, setPin] = React.useState('');
  const [step, setStep] = React.useState(direct ? 2 : 1);
  const isMobile = useIsMobile();
  const isCodeValid = isValidSyncCode(code);
  const isPinValid = pin.length === 4;

  React.useEffect(() => {
    if (namespaceString) {
      setCode(namespaceString.replace('-', '').toUpperCase());
    }
  }, [namespaceString]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      if (!isCodeValid) return;
      clickEvent({ action: ACTIONS.CONTROLLER_CODE_SUBMITTED, label: '' });
      setStep(2);
      return;
    }
    if (!isPinValid) return;
    if (direct) {
      clickEvent({ action: ACTIONS.CONTROLLER_CONNECT_ATTEMPT, label: LOCAL_SESSION });
      onSubmit(LOCAL_SESSION, pin, e);
      return;
    }
    const formattedCode = `${code.slice(0, 3)}-${code.slice(3)}`;
    clickEvent({ action: ACTIONS.CONTROLLER_CONNECT_ATTEMPT, label: formattedCode });
    onSubmit(formattedCode, pin, e);
  };

  return (
    <SyncConnectLayout
      activeTab="controller"
      title={TEXTS.CONTROLLER_TITLE}
      subtitle={direct && step === 2 ? '- On this network' : step === 2 ? '- Remotely control' : TEXTS.CONTROLLER_SUBTITLE}
      description={TEXTS.CONTROLLER_DESC}
    >
      <form className="sync-form" onSubmit={handleSubmit}>
        <Box variant="warm" className="sync-form__otp-box">
          {step === 2 && !direct && (
            <PrimaryButton
              type="button"
              variant="plain"
              mode="icon"
              size="sm"
              className="sync-form__back-btn"
              aria-label="Back"
              onClick={() => {
                clickEvent({ action: ACTIONS.CONTROLLER_BACK_CLICKED, label: '' });
                setStep(1);
              }}
            >
              <Icon name="arrow-left" className="sui-icon--base" />
            </PrimaryButton>
          )}
          {step === 1 ? (
            <SyncCodeInput
              key="controller-code"
              value={code}
              onChange={(v) => {
                setCode(v);
                onCodeChange(v);
              }}
              aria-label="Controller code"
              className={cx({ 'error-input': codeError })}
            />
          ) : (
            <>
              <p className="sync-form__otp-label">{direct ? "Enter the desktop's local PIN" : 'Enter your 4 digit PIN'}</p>
              <OtpInput
                key="controller-pin"
                length={4}
                type="numeric"
                size={isMobile ? 'sm' : 'lg'}
                value={pin}
                onChange={setPin}
                aria-label="Controller PIN"
                className={cx({ 'error-input': pinError })}
                autoFocus
              />
            </>
          )}
        </Box>
        {errorMessage && <p className="sync-form-error">{errorMessage}</p>}
        <PrimaryButton
          className="sync-form__connect-btn"
          type="submit"
          shape="rounded-lg"
          size={isMobile ? 'base' : 'lg'}
          disabled={step === 1 ? !isCodeValid : !isPinValid}
          leftIcon={
            step === 2 ? (
              <Icon name="cast" className={isMobile ? 'sui-icon--sm' : 'sui-icon--base'} />
            ) : undefined
          }
          rightIcon={
            step === 1 ? (
              <Icon
                name="arrow-right-circle-solid"
                className={isMobile ? 'sui-icon--sm' : 'sui-icon--base'}
              />
            ) : undefined
          }
        >
          {step === 1 ? 'Next' : 'Connect'}
        </PrimaryButton>
      </form>
      {!isDesktopPage && <PrimaryButton
        variant="link"
        className="sync-form__instructions-link"
        onClick={() => {
          clickEvent({ action: ACTIONS.CONTROLLER_INSTRUCTIONS_CLICKED, label: '' });
          window.open('https://support.khalisfoundation.org/support/solutions', '_blank');
        }}
      >
        Click here to read step by step Instructions
      </PrimaryButton>}
      <p className="sync-form__long-description">
        Control SikhiToTheMax on your computer using your mobile device. Sit anywhere in the Darbar Hall with the sangat or Keertani while still being able to control SikhiToTheMax. Bani Controller adds more flexibility and mobility to project Gurbani on to the big screen.
      </p>
    </SyncConnectLayout>
  );
};

export default ControllerConnectForm;
