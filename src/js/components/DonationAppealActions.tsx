import React from 'react';
import { Icon, PrimaryButton } from '@khalisfoundation/sikhi-ui';

import { ACTIONS, clickEvent } from '@/util/analytics';
import { DONATE_URL, NOTE_URL } from '@/util/donation-appeal';

const openInNewTab = (url: string) => {
  window.open(url, '_blank', 'noopener,noreferrer');
};

const CLICK_ACTIONS = {
  home: {
    help: ACTIONS.DONATION_HOME_HELP_CLICKED,
    readMore: ACTIONS.DONATION_HOME_READ_MORE_CLICKED,
  },
  notifications: {
    help: ACTIONS.DONATION_NOTIFICATIONS_HELP_CLICKED,
    readMore: ACTIONS.DONATION_NOTIFICATIONS_READ_MORE_CLICKED,
  },
};

interface DonationAppealActionsProps {
  /** Where the buttons are shown, so analytics can tell the clicks apart. */
  source: keyof typeof CLICK_ACTIONS;
}

/**
 * The year-end appeal's two buttons: "Help" opens the donation page and
 * "Read More" opens the note. Shared by the home page card and the entry in
 * the header notifications.
 */
export const DonationAppealActions: React.FC<DonationAppealActionsProps> = ({
  source,
}) => (
  <>
    <PrimaryButton
      variant="default"
      size="sm"
      type="button"
      onClick={() => {
        clickEvent({ action: CLICK_ACTIONS[source].help, label: source });
        openInNewTab(DONATE_URL);
      }}
    >
      Help <Icon name="heart-solid" className="sui-icon--sm" />
    </PrimaryButton>
    <PrimaryButton
      variant="ghost"
      size="sm"
      type="button"
      onClick={() => {
        clickEvent({ action: CLICK_ACTIONS[source].readMore, label: source });
        openInNewTab(NOTE_URL);
      }}
    >
      Read More
    </PrimaryButton>
  </>
);
