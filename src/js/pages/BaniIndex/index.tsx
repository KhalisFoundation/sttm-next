import React, { useEffect } from 'react';
import Link from 'next/link';
import { LabeledImage } from '@sikhi-ui/core';
import BreadCrumb from '@/components/Breadcrumb';
import { pageView, trackEvent, ACTIONS } from '../../util/analytics';
import { TEXTS } from '../../constants';
import { ROUTES } from '@/routes';

export const baniLinks = [
  { id: 'sri-guru-granth-sahib', href: `${ROUTES.BANI_INDEX}/sri-guru-granth-sahib`, src: '/assets/images/sggs-icon-sm.png', title: 'Sri Guru Granth Sahib Ji' },
  { id: 'sri-dasam-granth-sahib', href: `${ROUTES.BANI_INDEX}/sri-dasam-granth-sahib`, src: '/assets/images/sdgs-icon-sm.png', title: 'Sri Dasam Granth Sahib' },
  { id: 'bhai-nand-lal-vaaran', href: `${ROUTES.BANI_INDEX}/bhai-nand-lal-vaaran`, src: '/assets/images/bnl-icon-sm.png', title: 'Bhai Nand Lal Ji Vaaran' },
  { id: 'amrit-keertan', href: `${ROUTES.BANI_INDEX}/amrit-keertan`, src: '/assets/images/ak-icon-sm.png', title: 'Amrit Keertan' },
];

export const BaniIndex: React.FC = () => {
  useEffect(() => {
    pageView(ROUTES.BANI_INDEX);
  }, []);

  return (
    <div className="bani-index-links">
      <BreadCrumb links={[{ title: TEXTS.URIS.INDEX }]} />
      {baniLinks.map((link) => (
        <LabeledImage
          key={link.href}
          as={Link}
          href={link.href}
          src={link.src}
          alt={link.title}
          title={link.title}
          shape="rounded-2xl"
          size={240}
          onClick={() => trackEvent(ACTIONS.INDEX_ITEM_CLICKED, { index: 'bani', item_type: 'granth', item_id: link.id })}
        />
      ))}
    </div>
  );
};

export default BaniIndex;
