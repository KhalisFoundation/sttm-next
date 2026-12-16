import { IMultipleShabadsProps } from '@/types/multiple-shabads';

export const isShabadExistMultiview = (shabads: IMultipleShabadsProps[], verseId: number) =>
  shabads.findIndex((e) => e.type !== 'bani' && e.id === verseId) !== -1;

export const isBaniExistMultiview = (items: IMultipleShabadsProps[], baaniId: number) =>
  items.findIndex((e) => e.type === 'bani' && e.baaniId === baaniId) !== -1;
