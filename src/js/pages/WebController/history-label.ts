export const pickHistoryLabel = (
  data: unknown,
  type: 'shabad' | 'bani' | 'ceremony',
  fallback: string | number,
  preferVerseId?: number
): string => {
  if (!data || typeof data !== 'object') return String(fallback);
  const obj = data as Record<string, unknown>;
  const verses = (obj.verses as Array<Record<string, unknown>> | undefined) ?? [];
  const targetVerse =
    (preferVerseId !== undefined &&
      verses.find((v) => Number(v.verseId) === preferVerseId)) ||
    verses[0];
  const nestedVerse =
    (targetVerse?.verse as Record<string, unknown> | undefined) ?? undefined;
  const verseCandidates: unknown[] = [
    nestedVerse?.gurmukhi,
    nestedVerse?.gurmukhiUni,
    targetVerse?.gurmukhi,
    targetVerse?.Gurmukhi,
  ];
  const verseLabel = verseCandidates.find(
    (v) => typeof v === 'string' && (v as string).trim().length > 0
  );
  if (verseLabel) return verseLabel as string;
  const infoKey = type === 'bani' ? 'baniInfo' : type === 'ceremony' ? 'ceremonyInfo' : 'shabadInfo';
  const info = (obj[infoKey] as Record<string, unknown> | undefined) ?? {};
  const infoCandidates: unknown[] = [
    info.shabadName,
    info.gurmukhiUni,
    info.gurmukhi,
    info.title,
    info.baniName,
    info.ceremonyName,
  ];
  const infoLabel = infoCandidates.find(
    (v) => typeof v === 'string' && (v as string).trim().length > 0
  );
  return (infoLabel as string) ?? String(fallback);
};
