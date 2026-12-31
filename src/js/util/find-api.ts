// Client for the Khalis AI "find a Shabad" endpoint (`/find <description>`).
//
// Reached through the same-origin proxy at /api/khalis-ai/* like explain-api:
// the path here is just `find`, which lands on the backend's
// /api/khalis-ai/v1/find. The backend searches BaniDB for the description and
// returns ids only; each result is rendered from BaniDB here. When the reader
// asked about the Shabad (its raag, Ang or writer), it also returns a short
// sentence answering that, written from BaniDB's details.

const BASE = '/api/khalis-ai';

/** One Shabad the description matched, best first. */
export interface FoundShabad {
  shabadId: string;
  /** The line that best matches the description, when there is one. */
  verseId: string | null;
}

interface FindResponseResult {
  shabadId?: unknown;
  verseId?: unknown;
}

const toId = (value: unknown): string | null =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? String(value) : null;

/** The endpoint's results as FoundShabads, dropping any without a usable id. */
export function toFoundShabads(data: unknown): FoundShabad[] {
  const results = (data as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return [];
  return results.flatMap((item: FindResponseResult) => {
    const shabadId = toId(item?.shabadId);
    return shabadId ? [{ shabadId, verseId: toId(item?.verseId) }] : [];
  });
}

/** What a find returns: the matching Shabads, and the answer sentence when the reader asked about the Shabad. */
export interface FindResult {
  shabads: FoundShabad[];
  answer: string | null;
}

/** The endpoint's answer sentence, or null when it sent none. */
export function toFindAnswer(data: unknown): string | null {
  const answer = (data as { answer?: unknown } | null)?.answer;
  return typeof answer === 'string' && answer.trim() !== '' ? answer.trim() : null;
}

export async function findShabads(query: string, signal?: AbortSignal): Promise<FindResult> {
  const res = await fetch(`${BASE}/find`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
    signal,
  });

  if (!res.ok) {
    // RFC 7807 problem+json, as with explain: surface its wording.
    const problem = await res.json().catch(() => null);
    const message = problem?.detail || problem?.title;
    throw new Error(message ? `${message} (${res.status})` : `find request failed: ${res.status}`);
  }

  const data = await res.json();
  return { shabads: toFoundShabads(data), answer: toFindAnswer(data) };
}
