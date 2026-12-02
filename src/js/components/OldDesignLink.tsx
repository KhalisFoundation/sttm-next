import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { forgetNewDesign } from '@/util/design-preference';
import { OLD_DESIGN_ORIGIN, toOldDesignUrl } from '@/util/design-switch';

interface OldDesignLinkProps {
  className?: string;
  /** Where the link sits, for analytics (home banner, footer, sidebar). */
  source: string;
}

/**
 * "Go back to old version": opens the current page in the old design, in the
 * same tab. Clearing the preference first stops the old site redirecting an
 * opted-in user straight back here (#151).
 */
export const OldDesignLink: React.FC<OldDesignLinkProps> = ({ className, source }) => {
  const pathname = usePathname();
  // The server can't see the URL's query, so it renders the old home page and
  // the real target is filled in once mounted, and again on navigation.
  const [href, setHref] = useState(OLD_DESIGN_ORIGIN);
  useEffect(() => {
    setHref(toOldDesignUrl(window.location));
  }, [pathname]);

  // The query can change without the path (e.g. the next Shabad), so read the
  // URL again whenever the link is about to be used: hover (the status bar),
  // focus, mouse-down (middle-click) and right-click ("Open in new tab",
  // "Copy link"). Setting the element's href directly takes effect at once.
  const refreshHref = (event: React.SyntheticEvent<HTMLAnchorElement>) => {
    const target = toOldDesignUrl(window.location);
    event.currentTarget.href = target;
    setHref(target);
  };

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    refreshHref(event);
    clickEvent({ action: ACTIONS.NEW_DESIGN_BANNER_OLD_VERSION_CLICKED, label: source });
    forgetNewDesign();
  };

  return (
    <a
      className={className}
      href={href}
      onClick={handleClick}
      onMouseEnter={refreshHref}
      onFocus={refreshHref}
      onMouseDown={refreshHref}
      onContextMenu={refreshHref}
    >
      Go back to old version
    </a>
  );
};
