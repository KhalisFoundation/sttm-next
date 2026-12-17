// /sync in the desktop build (see `desktopPages` in next.config.js).
import React from 'react';
import SyncClient from './SyncClient';

export const metadata = { title: 'Sangat Sync - SikhiToTheMax' };

export default function Page() {
  return <SyncClient />;
}
