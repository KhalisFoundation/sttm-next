import React from 'react';
import { buildApiUrl } from '@sttm/banidb';
import PageLoader from '../PageLoader';
import Layout, { Stub } from './Layout';

const Hukamnama = ({ date }: { date?: string }) => {
  // @sttm/banidb types `hukam` as a number, but it takes 'today' or a date.
  const url = buildApiUrl({ hukam: date as unknown as number, API_URL: process.env.API_URL });

  return (
    <PageLoader url={url} errorBodyIsData>
      {({ loading, data }) => (loading ? <Stub /> : <Layout data={data} />)}
    </PageLoader>
  );
};

export default Hukamnama;
