import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

import Fetch, { FetchStatusError } from '../Fetch';

// jsdom has no Response; this is the part of one that Fetch reads.
const fakeResponse = (body: string, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.resolve().then(() => JSON.parse(body)),
  text: () => Promise.resolve(body),
});
const json = (body: unknown, status = 200) => fakeResponse(JSON.stringify(body), status);
const html = (status: number) => fakeResponse('<html>502 Bad Gateway</html>', status);

const Probe = ({ url }: { url: string }) => (
  <Fetch url={url} timeout={200}>
    {({ loading, data, error, refetch }) => (
      <div>
        {loading && <span>loading</span>}
        {!loading && error !== null ? <span>error:{error instanceof Error ? error.message : 'x'}</span> : null}
        {!loading && !error && <span>data:{JSON.stringify(data)}</span>}
        <button onClick={refetch}>retry</button>
      </div>
    )}
  </Fetch>
);

describe('Fetch', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('hands a successful JSON body to its children', async () => {
    global.fetch = jest.fn().mockResolvedValue(json({ ok: 1 })) as unknown as typeof fetch;
    render(<Probe url="/x" />);
    await waitFor(() => expect(screen.getByText('data:{"ok":1}')).toBeInTheDocument());
  });

  it('treats a non-OK response as an error, keeping a JSON body', async () => {
    global.fetch = jest.fn().mockResolvedValue(json({ error: true }, 500)) as unknown as typeof fetch;
    render(
      <Fetch url="/x">
        {({ loading, data, error }) =>
          loading ? null : <span>{error instanceof FetchStatusError ? `status ${error.status}` : 'no error'} / {JSON.stringify(data)}</span>
        }
      </Fetch>,
    );
    await waitFor(() => expect(screen.getByText('status 500 / {"error":true}')).toBeInTheDocument());
  });

  it('treats a non-JSON body (an HTML error page, a rate-limit text) as an error', async () => {
    global.fetch = jest.fn().mockResolvedValue(html(429)) as unknown as typeof fetch;
    render(<Probe url="/x" />);
    await waitFor(() => expect(screen.getByText(/^error:/)).toBeInTheDocument());
  });

  it('times out and can be retried', async () => {
    let calls = 0;
    global.fetch = jest.fn().mockImplementation(() => {
      calls += 1;
      return calls === 1 ? new Promise(() => {}) : Promise.resolve(json({ ok: 2 }));
    }) as unknown as typeof fetch;
    render(<Probe url="/x" />);
    await waitFor(() => expect(screen.getByText(/timed out/)).toBeInTheDocument(), { timeout: 2000 });
    fireEvent.click(screen.getByText('retry'));
    await waitFor(() => expect(screen.getByText('data:{"ok":2}')).toBeInTheDocument());
  });
});
