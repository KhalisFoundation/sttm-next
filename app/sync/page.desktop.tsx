// /sync in the desktop build (see `desktopPages` in next.config.js).
import React from 'react';
import { DesktopPage } from '@/components/DesktopPage';

export const metadata = { title: 'Sangat Sync - SikhiToTheMax' };

export default function Page() {
  return <DesktopPage page="sync" />;
}
