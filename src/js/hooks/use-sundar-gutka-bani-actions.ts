import { useDispatch } from 'react-redux';
import { usePathname } from 'next/navigation';

import { getShabadId, clickEvent, ACTIONS } from '@/util';
import { setModalOpen } from '@/features/actions';
import { setStagedBani } from '@/features/pothi/pothiSlice';
import { useShabadContext } from './use-shabad-context';

/**
 * Add to Pothi for a Sundar Gutka bani. A bani spans several angs and has no
 * single shabad, so it works on the bani itself. Multi View holds shabads
 * only, so banis aren't offered there. On a bani `getShabadId` resolves to
 * its baniId, the same id the favourite action uses.
 *
 * `baaniId` is undefined anywhere but a Sundar Gutka bani page; callers fall
 * back to their shabad actions then. `source` labels the analytics event.
 */
export function useSundarGutkaBaniActions(source: string) {
  const dispatch = useDispatch();
  const pathname = usePathname();
  const { shabadData } = useShabadContext();

  const info = shabadData?.info;
  const isSundarGutka = !!pathname?.startsWith('/sundar-gutka/');
  const baaniId = isSundarGutka && info ? Number(getShabadId(info)) || undefined : undefined;
  // The Unicode title. `info.gurmukhi` is the legacy ASCII form (e.g. "Sbd
  // hzwry"), which shows as Latin letters, so it's only a last resort.
  const title: string = info?.unicode || info?.gurmukhiUni || info?.baniName || info?.gurmukhi || '';

  const addToPothi = () => {
    if (baaniId == null) return;
    dispatch(setStagedBani({ baaniId, title }));
    clickEvent({ action: ACTIONS.ADD_TO_POTHI_CLICKED, label: `${source}:bani:${baaniId}` });
    dispatch(setModalOpen('addToPothi'));
  };

  return { isSundarGutka, baaniId, addToPothi };
}
