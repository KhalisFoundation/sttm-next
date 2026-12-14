import React from 'react';
import {
  Spinner,
  useIsDesktop,
  useIsMobile,
} from '@khalisfoundation/sikhi-ui';

import { TEXTS } from '../../constants';
import ControllerConnectForm from './ControllerConnectForm';
import { useControllerContent } from './use-controller-content';
import { ControllerTabletLayout, type MobileDrawer } from './ControllerTabletLayout';
import { ControllerDesktopLayout } from './ControllerDesktopLayout';

interface WebControllerPageProps {
  namespaceString?: string;
}

const WebControllerPage: React.FC<WebControllerPageProps> = (props) => {
  const [banisTabIndex, setBanisTabIndex] = React.useState(0);
  const [mobileTabIndex, setMobileTabIndex] = React.useState(0);
  const [mobileDrawer, setMobileDrawer] = React.useState<MobileDrawer>(null);
  const [drawerBaniQuery, setDrawerBaniQuery] = React.useState('');
  // Banis drawer on phones: 0 = All Banis, 1 = My Pothis.
  const [drawerBanisTab, setDrawerBanisTab] = React.useState(0);
  const isTablet = !useIsDesktop();
  // Phones have no room for a 4th bottom tab, so My Pothis moves into the
  // Banis drawer as a tab there; tablets keep it in the bottom bar.
  const isMobile = useIsMobile();

  const controller = useControllerContent({ initialNamespace: props.namespaceString });
  const {
    connected,
    namespaceString,
    setNamespaceString,
    loading,
    pinError,
    codeError,
    error,
    handleSubmit,
  } = controller;

  let errorMessage: string | undefined;
  if (error) {
    errorMessage = (pinError && TEXTS.CONTROLLER_ERROR('pin')) ||
      (codeError && TEXTS.CONTROLLER_ERROR('code')) ||
      TEXTS.CONTROLLER_ERROR();
  }

  if (loading && !connected) return (
    <div className="controller-loading">
      <Spinner />
    </div>
  );

  const shabadControlsProps = props as unknown as Record<string, unknown>;

  return (
    <>
      {connected ? (
        isTablet ? (
          <ControllerTabletLayout
            controller={controller}
            shabadControlsProps={shabadControlsProps}
            isMobile={isMobile}
            mobileTabIndex={mobileTabIndex}
            setMobileTabIndex={setMobileTabIndex}
            mobileDrawer={mobileDrawer}
            setMobileDrawer={setMobileDrawer}
            drawerBaniQuery={drawerBaniQuery}
            setDrawerBaniQuery={setDrawerBaniQuery}
            drawerBanisTab={drawerBanisTab}
            setDrawerBanisTab={setDrawerBanisTab}
          />
        ) : (
          <ControllerDesktopLayout
            controller={controller}
            shabadControlsProps={shabadControlsProps}
            banisTabIndex={banisTabIndex}
            setBanisTabIndex={setBanisTabIndex}
          />
        )
      ) : (
        <ControllerConnectForm
          namespaceString={namespaceString}
          errorMessage={errorMessage}
          codeError={codeError}
          pinError={pinError}
          onCodeChange={(code) => setNamespaceString(code)}
          onSubmit={handleSubmit}
        />
      )}
    </>
  );
};

export default WebControllerPage;
