import React from 'react';
import MyPothiFolderClient from './MyPothiFolderClient';
import { privateMetadata } from '@/util/link-preview';

export const metadata = privateMetadata('My Pothi');

export default function Page({
  params,
}: {
  params: Promise<{ folderId: string }>;
}) {
  return <MyPothiFolderClient params={params} />;
}
