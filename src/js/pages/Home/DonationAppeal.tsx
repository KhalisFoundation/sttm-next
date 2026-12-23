import React from 'react';
import { Box, Icon, PrimaryButton } from '@khalisfoundation/sikhi-ui';

const DONATE_URL = 'https://dvn.org/onlinesangat';
const NOTE_URL =
  'https://khalisfoundation.substack.com/p/i-need-your-help-with-khalis';

/** Midnight after 31 December 2026, in the reader's own time zone. */
const APPEAL_OVER = new Date(2027, 0, 1);

const openInNewTab = (url: string) => () => {
  window.open(url, '_blank', 'noopener,noreferrer');
};

/**
 * The year-end appeal: a card under the home page's shortcuts. It shows
 * through 31 December 2026 and then stops by itself, so no release is needed
 * on the day.
 */
export const DonationAppeal: React.FC = () => {
  if (Date.now() >= APPEAL_OVER.getTime()) return null;

  return (
    <aside className="donation-appeal" aria-label="Year-end appeal">
      <Box className="donation-appeal__card">
        <p className="donation-appeal__greeting" lang="pa">
          ਵਾਹਿਗੁਰੂ ਜੀ ਕਾ ਖਾਲਸਾ, ਵਾਹਿਗੁਰੂ ਜੀ ਕੀ ਫ਼ਤਿਹ
        </p>
        <p className="donation-appeal__title">SikhiToTheMax needs your help.</p>
        <p>
          We want to keep building it for you and your sangat, and we can’t do
          it alone. If it has been part of your day, please give{' '}
          <strong>before Dec 31</strong>, while your year-end seva is still
          doubled.
        </p>
        <div className="donation-appeal__actions">
          <PrimaryButton
            variant="default"
            size="sm"
            type="button"
            onClick={openInNewTab(DONATE_URL)}
          >
            Help <Icon name="heart-solid" className="sui-icon--sm" />
          </PrimaryButton>
          <PrimaryButton
            variant="ghost"
            size="sm"
            type="button"
            onClick={openInNewTab(NOTE_URL)}
          >
            Read More
          </PrimaryButton>
        </div>
      </Box>
    </aside>
  );
};
