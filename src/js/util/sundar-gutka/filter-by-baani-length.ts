import { SG_BAANIS_LENGTH_TO_EXISTS_MAP } from '@/constants/baanis';

/**
 * The verses of a Sundar Gutka bani that are in the chosen bani length
 * (SGPC, Medium, Taksal, Budha Dal), as the reader shows them. With no
 * length chosen, all of them.
 */
export function filterGurbaniOnSgBaaniLength<T extends object>(
  gurbani: T[],
  sgBaaniLength: string | null | undefined,
): T[] {
  const key = sgBaaniLength
    ? (SG_BAANIS_LENGTH_TO_EXISTS_MAP as Record<string, string>)[sgBaaniLength]
    : undefined;
  return key ? gurbani.filter((verse) => !!(verse as Record<string, unknown>)[key]) : gurbani;
}
