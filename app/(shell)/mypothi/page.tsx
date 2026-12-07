import React from 'react';
import MyPothiClient from './MyPothiClient';
import { privateMetadata } from '@/util/link-preview';

export const metadata = privateMetadata('My Pothi');

export default function Page() {
  return <MyPothiClient />;
}
