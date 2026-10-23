export interface WriterOption {
  writerID: number | string;
  writerEnglish: string;
}

// The writers filter list. Rejects (never hangs) when BaniDB can't be reached
// or answers with something other than its rows, so the caller keeps its
// default list.
export const getWriterList = async (): Promise<WriterOption[]> => {
  const url = process.env.WRITERS_API_URL || 'https://api.banidb.com/v2/writers/';

  const response = await fetch(url);
  if (!response.ok) throw new Error(`writers: ${response.status}`);
  const data: unknown = await response.json();
  const rows = (data as { rows?: unknown } | null)?.rows;
  if (!Array.isArray(rows)) throw new Error('writers: unexpected response');

  const writerList: WriterOption[] = rows
    .filter((writer) => !!writer && typeof writer === 'object')
    .map((writer: { WriterID: number | string; WriterEnglish: string }) => ({
      writerID: writer.WriterID,
      writerEnglish: writer.WriterEnglish,
    }));

  // Remove unknown writer
  const newWriterList = writerList.slice(1);

  // add at first position
  newWriterList.unshift({ writerID: 'all', writerEnglish: 'All Writers' });

  return newWriterList;
};
