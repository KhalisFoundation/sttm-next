import React from 'react';
import Link from 'next/link';
import { FatehTabs, FatehTabList, FatehTab } from '@khalisfoundation/sikhi-ui';
import { ROUTES } from '@/routes';
import { useIsDesktopPage } from '@/util/desktop-page';

interface SyncConnectLayoutProps {
  activeTab: 'sync' | 'controller';
  title: string;
  subtitle?: string;
  description: string;
  children: React.ReactNode;
}

export const SyncConnectLayout: React.FC<SyncConnectLayoutProps> = ({
  activeTab,
  title,
  subtitle,
  description,
  children,
}) => {
  const activeIndex = activeTab === 'sync' ? 0 : 1;
  // The desktop serves only the Bani Controller: there's no other page to switch to.
  const isDesktopPage = useIsDesktopPage();

  return (
    <div className="sync-connect-layout">
      {!isDesktopPage && (
        <FatehTabs
          className="sync-connect-layout__tabs"
          index={activeIndex}
          onChange={() => { /* navigation handled by Link */ }}
        >
          <FatehTabList variant="underline">
            <FatehTab>
              <Link href={ROUTES.SYNC} className="sync-connect-layout__tab-link">Sangat Sync</Link>
            </FatehTab>
            <FatehTab>
              <Link href={ROUTES.CONTROLLER} className="sync-connect-layout__tab-link">Bani Controller</Link>
            </FatehTab>
          </FatehTabList>
        </FatehTabs>
      )}

      <div className="sync-form__heading">
        <h1 className="sync-form__title">
          {title}
          {subtitle && <> <span className="sync-form__subtitle">{subtitle}</span></>}
        </h1>
        <p className="sync-form__description">{description}</p>
      </div>
      {children}
    </div>
  );
};
