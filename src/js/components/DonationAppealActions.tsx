import React from 'react';
import { Icon, PrimaryButton } from '@khalisfoundation/sikhi-ui';

import { DONATE_URL, NOTE_URL } from '@/util/donation-appeal';

const openInNewTab = (url: string) => {
  window.open(url, '_blank', 'noopener,noreferrer');
};

interface DonationAppealActionsProps {
  /** Runs when "Help" is pressed, before the donation page opens. */
  onHelp?: () => void;
}

/**
 * The year-end appeal's two buttons: "Help" opens the donation page and
 * "Read More" opens the note. Shared by the home page card and the entry in
 * the header notifications.
 */
export const DonationAppealActions: React.FC<DonationAppealActionsProps> = ({
  onHelp,
}) => (
  <>
    <PrimaryButton
      variant="default"
      size="sm"
      type="button"
      onClick={() => {
        onHelp?.();
        openInNewTab(DONATE_URL);
      }}
    >
      Help <Icon name="heart-solid" className="sui-icon--sm" />
    </PrimaryButton>
    <PrimaryButton
      variant="ghost"
      size="sm"
      type="button"
      onClick={() => openInNewTab(NOTE_URL)}
    >
      Read More
    </PrimaryButton>
  </>
);
