import React from 'react';
import ControlNamespaceClient from './ControlNamespaceClient';
import { privateMetadata } from '@/util/link-preview';

export const metadata = privateMetadata('Web Controller');

export default function Page() {
  return <ControlNamespaceClient />;
}
