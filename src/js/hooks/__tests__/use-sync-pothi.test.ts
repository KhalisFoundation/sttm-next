import { mergePothi, isSamePothiState } from '../use-sync-pothi';
import type {
  PothiState,
  PothiFolder,
  PothiItem,
  PothiShabadItem,
  PothiBaniItem,
} from '@/features/pothi/pothiSlice';

const pShabad = (
  id: string,
  shabadId: number,
  verseId?: number,
  pinned?: boolean,
): PothiShabadItem => ({ id, type: 'shabad', shabadId, verseId, title: `s-${id}`, pinned });
const pBani = (id: string, baaniId: number): PothiBaniItem => ({
  id,
  type: 'bani',
  baaniId,
  title: `b-${id}`,
});
const pFolder = (
  id: string,
  name: string,
  items: PothiItem[],
  extra: Partial<PothiFolder> = {},
): PothiFolder => ({ id, name, source: 'mypothi', items, createdAt: 1, updatedAt: 2, ...extra });
const state = (folders: PothiFolder[], rest: Partial<PothiState> = {}): PothiState => ({
  folders,
  stagedBani: null,
  ...rest,
});

describe('mergePothi', () => {
  it('unions and dedupes items in a matched folder', () => {
    const server = state([pFolder('f', 'F', [pShabad('a', 10, 5)])]);
    const local = state([pFolder('f', 'F', [pShabad('b', 10, 5), pShabad('c', 10, 6)])]);
    const { folders } = mergePothi(server, local);
    expect(folders[0].items.map((i) => i.id)).toEqual(['a', 'c']);
  });

  // Regression: a freshly added shabad/bani vanished on reload because the
  // merged folder inherited the server's older `updatedAt`, so the follow-up
  // PUT lost the server's strictly-greater last-write-wins guard (silent
  // no-op), the item was marked synced, and the next merge dropped it.
  it('advances a matched folder to the newer LOCAL clock when it folds in a local-only item', () => {
    const server = state([pFolder('f', 'F', [pShabad('a', 10, 5)], { updatedAt: 2 })]);
    // the add reducer stamped the folder clock to 5 when the new item was added
    const local = state([
      pFolder('f', 'F', [pShabad('a', 10, 5), pShabad('c', 11, 6)], { updatedAt: 5 }),
    ]);
    const { folders } = mergePothi(server, local);
    expect(folders[0].items.map((i) => i.id)).toEqual(['a', 'c']);
    expect(folders[0].updatedAt).toBe(5); // > server's 2, so the re-save wins
  });

  it('keeps the server clock when it is newer than local and nothing was folded in', () => {
    const server = state([pFolder('f', 'F', [pShabad('a', 10, 5)], { updatedAt: 9 })]);
    const local = state([pFolder('f', 'F', [pShabad('a', 10, 5)], { updatedAt: 3 })]);
    const { folders } = mergePothi(server, local);
    expect(folders[0].updatedAt).toBe(9); // no local change → no bump
  });

  // Regression (multi-device): the server folder was bumped past our local
  // add-time on another device, so the plain local clock (3) would TIE/TRAIL the
  // server's (9) and the PUT would silently lose. When a local-only item is
  // folded in we must advance to strictly past the server's clock (10), or the
  // add is silently dropped on the next merge.
  it('advances past the server clock when it is newer but a local-only item is folded in', () => {
    const server = state([pFolder('f', 'F', [pShabad('a', 10, 5)], { updatedAt: 9 })]);
    const local = state([
      pFolder('f', 'F', [pShabad('a', 10, 5), pShabad('c', 11, 6)], { updatedAt: 3 }),
    ]);
    const { folders } = mergePothi(server, local);
    expect(folders[0].items.map((i) => i.id)).toEqual(['a', 'c']);
    expect(folders[0].updatedAt).toBe(10); // server 9 + 1, so the PUT wins
  });

  it('carries a local pin onto the server item and moves pinned items to the front', () => {
    const server = state([pFolder('f', 'F', [pShabad('a', 10, 5), pShabad('b', 11, 1)])]);
    // same key as b (s:11:1) but pinned locally
    const local = state([pFolder('f', 'F', [pShabad('b2', 11, 1, true)])]);
    const { folders } = mergePothi(server, local);
    const items = folders[0].items;
    expect(items[0].id).toBe('b'); // b moved to front, pin carried
    expect(items[0].pinned).toBe(true);
    expect(items.map((i) => i.id)).toEqual(['b', 'a']);
  });

  it('leads the folder list with pinned folders', () => {
    const server = state([pFolder('f1', 'One', []), pFolder('f2', 'Two', [])]);
    const local = state([pFolder('f2', 'Two', [], { pinned: true })]);
    const { folders } = mergePothi(server, local);
    expect(folders.map((f) => f.name)).toEqual(['Two', 'One']);
    expect(folders[0].pinned).toBe(true);
  });

  it('lets the server isPublic win, and falls back to local when server is unset', () => {
    const serverWins = mergePothi(
      state([pFolder('f', 'F', [], { isPublic: true })]),
      state([pFolder('f', 'F', [], { isPublic: false })]),
    );
    expect(serverWins.folders[0].isPublic).toBe(true);

    const localFallback = mergePothi(
      state([pFolder('f', 'F', [])]), // server isPublic undefined
      state([pFolder('f', 'F', [], { isPublic: true })]),
    );
    expect(localFallback.folders[0].isPublic).toBe(true);
  });

  it('preserves the server stagedBani and appends local-only folders', () => {
    const server = state([pFolder('s', 'Server', [])], { stagedBani: { baaniId: 1, title: 'x' } });
    const local = state([pFolder('L', 'Local', [pBani('z', 9)])]);
    const { folders, stagedBani } = mergePothi(server, local);
    expect(folders.map((f) => f.name)).toEqual(['Server', 'Local']);
    expect(stagedBani).toEqual({ baaniId: 1, title: 'x' });
  });

  describe('cross-device deletes (the unsynced flag)', () => {
    it('drops a confirmed-synced folder (unsynced:false) the server no longer has (deleted on another app)', () => {
      // A,B,C were synced; another device (Sundar Gutka) deleted C → server has A,B.
      const server = state([pFolder('a', 'A', []), pFolder('b', 'B', [])]);
      const local = state([
        pFolder('a', 'A', []),
        pFolder('b', 'B', []),
        pFolder('c', 'C', [], { unsynced: false }),
      ]);
      const { folders } = mergePothi(server, local);
      expect(folders.map((f) => f.id)).toEqual(['a', 'b']); // C is NOT resurrected
    });

    it('keeps an unsynced folder (unsynced:true) not on the server (created offline, never synced)', () => {
      const server = state([pFolder('a', 'A', []), pFolder('b', 'B', [])]);
      const local = state([pFolder('a', 'A', []), pFolder('d', 'D', [], { unsynced: true })]);
      const { folders } = mergePothi(server, local);
      expect(folders.map((f) => f.id).sort()).toEqual(['a', 'b', 'd']);
    });

    it('drops every folder when the server is empty and all were confirmed-synced (all deleted remotely)', () => {
      const server = state([]);
      const local = state([
        pFolder('a', 'A', [], { unsynced: false }),
        pFolder('b', 'B', [], { unsynced: false }),
      ]);
      const { folders } = mergePothi(server, local);
      expect(folders).toEqual([]);
    });

    it('keeps a pre-flag folder (unsynced undefined) not on the server, so migration never drops it', () => {
      const server = state([pFolder('a', 'A', [])]);
      const local = state([pFolder('a', 'A', []), pFolder('c', 'C', [])]); // C has no unsynced
      const { folders } = mergePothi(server, local);
      expect(folders.map((f) => f.id)).toEqual(['a', 'c']);
    });

    // Same rules, one level down — items inside a matched folder.
    it('drops a confirmed-synced ITEM (unsynced:false) the server no longer has (removed on another app)', () => {
      const server = state([pFolder('f', 'F', [pShabad('a', 10, 5)])]);
      const local = state([
        pFolder('f', 'F', [pShabad('a', 10, 5), { ...pShabad('b', 11, 1), unsynced: false }]),
      ]);
      const { folders } = mergePothi(server, local);
      expect(folders[0].items.map((i) => i.id)).toEqual(['a']); // b is NOT resurrected
    });

    it('keeps an unsynced ITEM (unsynced:true) not on the server', () => {
      const server = state([pFolder('f', 'F', [pShabad('a', 10, 5)])]);
      const local = state([
        pFolder('f', 'F', [pShabad('a', 10, 5), { ...pShabad('b', 11, 1), unsynced: true }]),
      ]);
      const { folders } = mergePothi(server, local);
      expect(folders[0].items.map((i) => i.id).sort()).toEqual(['a', 'b']);
    });

    it('keeps a pre-flag ITEM (undefined) not on the server, so migration never drops it', () => {
      const server = state([pFolder('f', 'F', [pShabad('a', 10, 5)])]);
      const local = state([pFolder('f', 'F', [pShabad('a', 10, 5), pShabad('b', 11, 1)])]);
      const { folders } = mergePothi(server, local);
      expect(folders[0].items.map((i) => i.id)).toEqual(['a', 'b']);
    });
  });
});

describe('isSamePothiState', () => {
  const base = state([pFolder('f', 'F', [pShabad('a', 10, 5)])]);

  it('is true for structurally equal states', () => {
    expect(isSamePothiState(base, state([pFolder('f', 'F', [pShabad('DIFF', 10, 5)])]))).toBe(true);
  });

  it('is false when isPublic or a pin flips (they must trigger a save)', () => {
    expect(
      isSamePothiState(base, state([pFolder('f', 'F', [pShabad('a', 10, 5)], { isPublic: true })])),
    ).toBe(false);
    expect(
      isSamePothiState(base, state([pFolder('f', 'F', [pShabad('a', 10, 5, true)])])),
    ).toBe(false);
  });
});
