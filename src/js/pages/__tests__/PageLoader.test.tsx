import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@khalisfoundation/sikhi-ui', () => ({
  PrimaryButton: ({ children, onClick }: { children: React.ReactNode; onClick: () => void }) => (
    <button onClick={onClick}>{children}</button>
  ),
}));
jest.mock('../Search/Layout', () => ({ Stub: () => <div>stub</div> }));
jest.mock('react-redux', () => ({ connect: () => (c: unknown) => c }));

import PageLoader from '../PageLoader';

// jsdom has no Response; this is the part of one that Fetch reads.
const fakeResponse = (body: string, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.resolve().then(() => JSON.parse(body)),
  text: () => Promise.resolve(body),
});
const json = (body: unknown, status = 200) => fakeResponse(JSON.stringify(body), status);

describe('PageLoader', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('shows an error with Try again inside the pane when the request fails', async () => {
    global.fetch = jest.fn().mockResolvedValue(fakeResponse('nope', 502)) as unknown as typeof fetch;
    render(<PageLoader url="/x">{({ loading, data }) => <span>{loading ? 'loading' : `data ${JSON.stringify(data)}`}</span>}</PageLoader>);
    await waitFor(() => expect(screen.getByText(/couldn't load this page/)).toBeInTheDocument());
    expect(screen.getByText('Try again')).toBeInTheDocument();
  });

  it('shows the error for a 200 whose body is not an object', async () => {
    global.fetch = jest.fn().mockResolvedValue(json('just a string')) as unknown as typeof fetch;
    render(<PageLoader url="/x">{({ loading }) => <span>{loading ? 'loading' : 'rendered'}</span>}</PageLoader>);
    await waitFor(() => expect(screen.getByText(/couldn't load this page/)).toBeInTheDocument());
  });

  it('hands a JSON error body to the page when asked to', async () => {
    global.fetch = jest.fn().mockResolvedValue(json({ error: true, data: { errorDescription: 'No hukamnama' } }, 404)) as unknown as typeof fetch;
    render(
      <PageLoader url="/x" errorBodyIsData>
        {({ loading, data }) => <span>{loading ? 'loading' : `page got ${data?.data?.errorDescription}`}</span>}
      </PageLoader>,
    );
    await waitFor(() => expect(screen.getByText('page got No hukamnama')).toBeInTheDocument());
  });

  it('renders the data when all is well', async () => {
    global.fetch = jest.fn().mockResolvedValue(json({ verses: [] })) as unknown as typeof fetch;
    render(<PageLoader url="/x">{({ loading, data }) => <span>{loading ? 'loading' : `verses ${data.verses.length}`}</span>}</PageLoader>);
    await waitFor(() => expect(screen.getByText('verses 0')).toBeInTheDocument());
  });
});
