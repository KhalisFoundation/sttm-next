// Correlates a search submit with the results/clicks it produces, WITHOUT
// putting a tracking id in the URL. The search results page mounts fresh (a
// route change), so component-local state is lost — but this module variable
// lives in browser JS memory, which survives an App Router soft navigation and
// is naturally cleared on a hard reload. That gives exactly the right scope:
// ephemeral, per tab-session, never persisted.
//
// The `query` guard keeps it correct across cold loads and pagination: a stale
// id is only reused when the query still matches (same search), otherwise the
// caller gets undefined.

let current: { id: string; query: string } | null = null;

const newId = (): string =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `search-${Date.now()}-${Math.random().toString(16).slice(2)}`;

/** Begin a new search flow (on submit). Returns the minted flow id. */
export const startSearchFlow = (query: string): string => {
  current = { id: newId(), query };
  return current.id;
};

/** The current search flow id, but only if it belongs to `query`. */
export const getSearchFlowId = (query: string): string | undefined =>
  current && current.query === query ? current.id : undefined;
