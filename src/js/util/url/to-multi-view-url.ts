import type { IMultipleShabadsProps } from '@/types/multiple-shabads';
import type { PothiItem } from '@/features/pothi/pothiSlice';
import { ROUTES } from '@/routes';
import { toMultipleShabadsURL } from './to-multiple-shabad-url';

// What Multi View's Display button opens. Shabads alone keep the shabad page
// (`/shabad?id=1,2`). With a bani among them, the Multi View page reads them
// all in order: `/multi-view?items=shabad:1:4,bani:2` (a shabad's id, then
// the verse to highlight; a bani's id).
export function toMultiViewURL(entries: IMultipleShabadsProps[]): string {
  if (!entries.some((entry) => entry.type === 'bani')) {
    return toMultipleShabadsURL({
      shabadData: entries.map((entry) => [
        'shabadId' in entry ? entry.shabadId : undefined,
        entry.id,
      ]),
    });
  }
  const items = entries
    .map((entry) => {
      if (entry.type === 'bani') return `bani:${entry.baaniId}`;
      if (entry.shabadId == null) return null;
      return entry.id != null ? `shabad:${entry.shabadId}:${entry.id}` : `shabad:${entry.shabadId}`;
    })
    .filter(Boolean);
  return `${ROUTES.MULTI_VIEW}?items=${items.join(',')}`;
}

const isId = (value: string | undefined) => !!value && /^\d+$/.test(value);

// The items of a Multi View page address, in order. Anything unreadable is
// left out.
export function parseMultiViewItems(param: string | null): PothiItem[] {
  if (!param) return [];
  return param.split(',').flatMap((part, index): PothiItem[] => {
    const [type, id, verseId] = part.split(':');
    if (!isId(id)) return [];
    if (type === 'bani')
      return [{ id: `${index}-bani-${id}`, type: 'bani', baaniId: Number(id), title: '' }];
    if (type === 'shabad')
      return [
        {
          id: `${index}-shabad-${id}`,
          type: 'shabad',
          shabadId: Number(id),
          verseId: isId(verseId) ? Number(verseId) : undefined,
          title: '',
        },
      ];
    return [];
  });
}
