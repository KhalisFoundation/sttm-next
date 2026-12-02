import React, { useEffect, useState } from 'react';
import { Box, PrimaryButton, CloseButton } from '@khalisfoundation/sikhi-ui';
import { openFreshworksWidget } from '@/util/freshworks';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { OldDesignLink } from '@/components/OldDesignLink';
import {
  isNewDesignBannerDismissed,
  dismissNewDesignBanner,
  setNewDesignBannerVisible,
} from '@/util/new-design-banner';

export const NewDesignBanner: React.FC = () => {
  const [dismissed, setDismissed] = useState(isNewDesignBannerDismissed);

  // Keep the shared visibility store in sync so the footer can hide its own
  // copy of these links while the banner is showing.
  useEffect(() => {
    setNewDesignBannerVisible(!dismissed);
    return () => setNewDesignBannerVisible(false);
  }, [dismissed]);

  if (dismissed) return null;

  const handleDismiss = () => {
    clickEvent({ action: ACTIONS.NEW_DESIGN_BANNER_DISMISSED, label: 'home' });
    dismissNewDesignBanner();
    setDismissed(true);
  };

  const handleFeedback = () => {
    clickEvent({ action: ACTIONS.NEW_DESIGN_BANNER_FEEDBACK_CLICKED, label: 'home' });
    openFreshworksWidget();
    // Just hide it for this visit — not a real dismissal, so no localStorage
    // write. It should still show again next time the user loads the page.
    setDismissed(true);
  };

  return (
    <Box variant="glass" className="banner-glass new-design-banner">
      <CloseButton
        className="banner-glass-close"
        onClick={handleDismiss}
      />
      <span className="banner-glass-message">
        You&apos;re using our newer design. We&apos;d love to hear your feedback!
      </span>
      <div className="new-design-banner__actions">
        <PrimaryButton variant="default" size="sm" type="button" onClick={handleFeedback}>
          Give Feedback
        </PrimaryButton>
        <OldDesignLink className="banner-glass-link" source="home" />
      </div>
    </Box>
  );
};
