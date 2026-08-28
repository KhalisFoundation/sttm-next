import React from 'react';
import { PrimaryButton, Icon } from '@sikhi-ui/core';
import { trackEvent, ACTIONS } from '@/util/analytics';

const DONATE_URL = 'https://khalisfoundation.org/donate/';

const DonateButton: React.FC = () => {
  const handleClick = () => {
    trackEvent(ACTIONS.DONATE_CLICKED, {});
    window.open(DONATE_URL, '_blank', 'noopener,noreferrer');
  };

  return (
    <PrimaryButton variant="warning" onClick={handleClick} shape="circle" className="donate-button">
      <Icon name="heart-solid" className="sui-icon--base" /> Donate
    </PrimaryButton>
  );
};

export default DonateButton;
