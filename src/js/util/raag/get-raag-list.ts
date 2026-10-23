export interface RaagOption {
  raagID: number | string;
  raagEnglish: string;
}

// The raags filter list. Rejects (never hangs) when BaniDB can't be reached
// or answers with something other than its rows, so the caller keeps its
// default list.
export const getRaagList = async (): Promise<RaagOption[]> => {
  const url = process.env.RAAGS_API_URL || 'https://api.banidb.com/v2/raags';

  const response = await fetch(url);
  if (!response.ok) throw new Error(`raags: ${response.status}`);
  const data: unknown = await response.json();
  const rows = (data as { rows?: unknown } | null)?.rows;
  if (!Array.isArray(rows)) throw new Error('raags: unexpected response');

  const raagList: RaagOption[] = rows
    .filter((raag) => !!raag && typeof raag === 'object')
    .map((raag: { RaagID: number | string; RaagEnglish: string }) => ({
      raagID: raag.RaagID,
      raagEnglish: raag.RaagEnglish,
    }));

  // add "All Raags" at first position
  raagList.unshift({ raagID: 'all', raagEnglish: 'All Raags' });

  return raagList;
};
