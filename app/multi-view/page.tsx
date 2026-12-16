import React from 'react';
import MultiViewClient from './MultiViewClient';
import { privateMetadata } from '@/util/link-preview';

export const metadata = privateMetadata('Multi View');

export default function Page() {
  return <MultiViewClient />;
}
