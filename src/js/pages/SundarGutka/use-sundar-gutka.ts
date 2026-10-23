import { useState, useEffect } from 'react';

export interface SundarGutkaBaani {
  ID: number;
  gurmukhi: string;
  gurmukhiUni: string;
  transliteration: string;
}

let cachedBaanies: SundarGutkaBaani[] | null = null;
let inFlightFetch: Promise<SundarGutkaBaani[]> | null = null;

// Only entries with the fields the panels, the meta header and the slug
// mapper read; an unexpected body gives an empty list, never a throw.
const toBaanies = (data: unknown): SundarGutkaBaani[] =>
  Array.isArray(data)
    ? data.filter(
        (b): b is SundarGutkaBaani =>
          !!b && typeof b === 'object' && typeof b.ID === 'number' && typeof b.transliteration === 'string',
      )
    : [];

// Shared fetch/cache so non-component callers (e.g. default-folder seeding
// in useSyncFolders) reuse the same request/cache as the hook below instead
// of issuing a second one. Only a usable list is cached: a failure is retried
// by the next caller rather than remembered for the life of the page.
export function getSundarGutkaBaanies(): Promise<SundarGutkaBaani[]> {
  if (cachedBaanies) return Promise.resolve(cachedBaanies);
  if (inFlightFetch) return inFlightFetch;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  inFlightFetch = fetch(process.env.BANIS_API_URL!, { signal: controller.signal })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`banis: ${r.status}`))))
    .then((data: unknown) => {
      const baanies = toBaanies(data);
      if (baanies.length) cachedBaanies = baanies;
      return baanies;
    })
    .catch(() => [])
    .finally(() => {
      clearTimeout(timer);
      inFlightFetch = null;
    });

  return inFlightFetch;
}

export function useSundarGutka() {
  const [baanies, setBaanies] = useState<SundarGutkaBaani[] | null>(cachedBaanies);
  const [isLoading, setIsLoading] = useState(cachedBaanies === null);

  useEffect(() => {
    if (cachedBaanies) return;

    getSundarGutkaBaanies().then((data) => {
      setBaanies(data);
      setIsLoading(false);
    });
  }, []);

  return { baanies, isLoading };
}
