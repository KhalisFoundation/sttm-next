import React, { useEffect, useState } from 'react';
import { PrimaryButton, Icon, FatehLinkBar } from '@khalisfoundation/sikhi-ui';
import DonateButton from './DonateButton';
import { ROUTES } from '@/routes';
import { openFreshworksWidget } from '@/util/freshworks';
import { clickEvent, ACTIONS } from '@/util/analytics';
import {
  isNewDesignBannerVisible,
  subscribeNewDesignBannerVisibility,
} from '@/util/new-design-banner';
import { OldDesignLink } from './OldDesignLink';

const footerLinks = [
  { id: 'help', label: 'Help', href: 'https://support.khalisfoundation.org/' },
  { id: 'about', label: 'About Us', href: ROUTES.ABOUT },
  { id: 'legal', label: 'Legal', href: ROUTES.TERMS },
  { id: 'download', label: 'Download', href: 'https://khalisfoundation.org/portfolio/sikhitothemax/' },
];

const Footer: React.FC = () => {
  // The home-page "new design" banner carries the same two links; while it's
  // visible, don't show the footer copy as well.
  const [bannerVisible, setBannerVisible] = useState(isNewDesignBannerVisible);
  useEffect(() => subscribeNewDesignBannerVisibility(setBannerVisible), []);

  const handleFeedback = () => {
    clickEvent({ action: ACTIONS.NEW_DESIGN_BANNER_FEEDBACK_CLICKED, label: 'footer' });
    openFreshworksWidget();
  };

  return (
    <footer className="footer">
      <div className="footer__left">
        <PrimaryButton
          className="footer__help-button"
          size="sm"
          shape="circle"
          onClick={() => { clickEvent({ action: ACTIONS.FOOTER_NEED_HELP, label: 'footer' }); openFreshworksWidget(); }}
        >
          <Icon name="question-circle" className="sui-icon--base" />
          Need Help?
        </PrimaryButton>
        <FatehLinkBar
          links={footerLinks}
          className="footer__links"
          onChange={(id) => clickEvent({ action: ACTIONS.FOOTER_LINK_CLICKED, label: id })}
        />
      </div>
      {!bannerVisible && (
        <div className="footer__whatsnew">
          <button type="button" className="footer__whatsnew-link" onClick={handleFeedback}>
            Give feedback
          </button>
          <span className="footer__whatsnew-sep" aria-hidden="true">&middot;</span>
          <OldDesignLink className="footer__whatsnew-link" source="footer" />
        </div>
      )}
      <div className="footer__right">
        <span className="footer__copyright">
          Copyright &copy; 2026 Khalis Foundation,<br />
          SikhiToTheMax Trademark SHARE Charity, UK
        </span>
        <DonateButton />
      </div>
    </footer>
  );
};

export default Footer;
