import { parseMultiViewItems, toMultiViewURL } from '../to-multi-view-url';

describe('the Multi View page address', () => {
  it('reads back every shabad and bani, in order, with the verse to highlight', () => {
    const url = toMultiViewURL([
      { verseId: 4, id: 4, shabadId: 1 },
      { type: 'bani', id: 2, baaniId: 2, title: 'ਜਪੁਜੀ ਸਾਹਿਬ' },
      { verseId: 90, id: 90, shabadId: 12 },
    ]);
    const items = parseMultiViewItems(
      new URL(url, 'https://x').searchParams.get('items')
    );
    expect(
      items.map((item) =>
        item.type === 'bani'
          ? ['bani', item.baaniId]
          : ['shabad', item.shabadId, item.verseId]
      )
    ).toEqual([
      ['shabad', 1, 4],
      ['bani', 2],
      ['shabad', 12, 90],
    ]);
  });

  it('leaves out parts it cannot read', () => {
    expect(
      parseMultiViewItems('bani:x,ang:3,shabad:7,,bani:9').map(
        (item) => item.type
      )
    ).toEqual(['shabad', 'bani']);
    expect(parseMultiViewItems(null)).toEqual([]);
  });
});
