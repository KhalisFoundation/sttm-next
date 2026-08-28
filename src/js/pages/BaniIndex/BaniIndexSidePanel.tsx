import React from 'react';
import Link from 'next/link';
import { LabeledImage } from '@sikhi-ui/core';

import { trackEvent, ACTIONS } from '@/util/analytics';

import { baniLinks } from './index';

// Narrow side-panel version of the Bani Index (the same static granth links
// shown on /index), rendered as a compact vertical list for the shabad-page
// rail. Close button lives in BaaniPageLayout (as a sibling of
// .rail-side-panel__clip), so it can float past this panel's own right edge
// instead of being clipped by the width-animation wrapper.
export const BaniIndexSidePanel: React.FC = () => {
  return (
  <aside className="bani-index-side-panel">
    <h2 className="bani-index-side-panel__title">Index</h2>
    <div className="bani-index-side-panel__links">
      {baniLinks.map((link) => (
        <LabeledImage
          key={link.href}
          as={Link}
          href={link.href}
          src={link.src}
          alt={link.title}
          title={link.title}
          shape="rounded-lg"
          size={96}
          onClick={() => trackEvent(ACTIONS.INDEX_ITEM_CLICKED, { index: 'bani', item_type: 'granth', item_id: link.id, source: 'side_panel' })}
        />
      ))}
    </div>
  </aside>
  );
};

export default BaniIndexSidePanel;
