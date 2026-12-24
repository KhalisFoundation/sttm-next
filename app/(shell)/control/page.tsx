import React from 'react';
import ControlClient from './ControlClient';
import { privateMetadata } from '@/util/link-preview';

export const metadata = privateMetadata('Web Controller');

export default function Page() {
  return <ControlClient />;
}
