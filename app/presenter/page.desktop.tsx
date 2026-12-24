// /presenter in the desktop build (see `desktopPages` in next.config.js): the
// Bani Controller shows the projector preview with it (/presenter?embed=1).
import React from 'react';
import PresenterClient from './PresenterClient';

export const metadata = { title: 'Presenter - SikhiToTheMax' };

export default function Page() {
  return <PresenterClient />;
}
