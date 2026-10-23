import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { newId } from '@/util/misc/new-id';

// --- Item types ------------------------------------------------------
//
// Pothi entries are stored as a single ordered list `folder.items`
// that interleaves shabads and banis, so the user controls reading
// order via drag-to-sort. The two flavors share a stable `id` used as
// the drag key and the remove target.

export interface PothiShabadItem {
  id: string;
  type: 'shabad';
  shabadId: number;
  verseId?: number;
  title: string;
  /** Optional user-set custom name; overrides `title` in the UI. */
  name?: string;
  /** Cached opening-verses snippet (unicode); shown in the list w/o a fetch. */
  preview?: string;
  /** Pinned to the top of the folder (kept at the front of `items`). */
  pinned?: boolean;
  /** Client-only. `true` = added on this device, not yet confirmed synced.
   *  Same role as the folder flag, one level down: lets the item merge drop a
   *  remotely-deleted item instead of resurrecting it. Stripped at the API
   *  boundary; `undefined` (pre-flag) = kept, never dropped. */
  unsynced?: boolean;
}

export interface PothiBaniItem {
  id: string;
  type: 'bani';
  baaniId: number;
  title: string;
  /** Optional user-set custom name; overrides `title` in the UI. */
  name?: string;
  /** Cached opening-verses snippet (unicode); shown in the list w/o a fetch. */
  preview?: string;
  /** Pinned to the top of the folder (kept at the front of `items`). */
  pinned?: boolean;
  /** Client-only. `true` = added on this device, not yet confirmed synced.
   *  Same role as the folder flag, one level down: lets the item merge drop a
   *  remotely-deleted item instead of resurrecting it. Stripped at the API
   *  boundary; `undefined` (pre-flag) = kept, never dropped. */
  unsynced?: boolean;
}

export type PothiItem = PothiShabadItem | PothiBaniItem;

// Modal-staging shape — what the "Add to Pothi" flow holds in
// `state.pothi.stagedBani` before constructing the full PothiBaniItem
// at dispatch time.
export interface PothiBani {
  baaniId: number;
  title: string;
}

export interface PothiFolder {
  id: string;
  name: string;
  /** Constant for this slice — MyPothi folders only. Carried as a
   *  literal so the API client + unified MyPothi page can route
   *  mutations by `source` without per-call decisions. */
  source: 'mypothi';
  items: PothiItem[];
  /** ms epoch — used for sort + display in the folders list. */
  createdAt: number;
  updatedAt: number;
  /** Sharing flag — when true, the folder is reachable anonymously
   *  via /public/pothi/{ownerId}/{id}. SG folders cannot be public
   *  (server enforces with a 400). Optional + defaults to false so
   *  legacy rows hydrate cleanly. */
  isPublic?: boolean;
  /** Pinned to the top of the folder list (kept at the front of `folders`). */
  pinned?: boolean;
  /** Client-only. `true` = created on this device and not yet confirmed synced
   *  to the server. Cleared to `false` once a sync/save round-trips it. Used by
   *  the sync merge to tell a fresh offline folder (keep & push) apart from one
   *  the server dropped since we last synced (deleted on another device → drop),
   *  so a cross-device delete isn't resurrected. `undefined` = a folder from
   *  before this flag existed → treated as "keep" (never dropped) so no
   *  pre-existing folder is lost; the next sync marks it `false`. Stripped at the
   *  API boundary (`toServerFolder`), so it never reaches the server. */
  unsynced?: boolean;
}

export interface PothiState {
  folders: PothiFolder[];
  /** Owner's user id from `GET /folders`. Public share links are keyed by
   *  (ownerId, folderId), so we keep it here to build them. Optional —
   *  populated on the first server sync. */
  ownerId?: string;
  /** The user this persisted state belongs to (their `nameID`), stamped on each
   *  sync. On the next sync we compare it to the current user; a mismatch means
   *  a different account is now signed in (or the session expired and someone
   *  else logged in), so the state is reset before merging — the account, not
   *  the logout URL, is what triggers clearing. */
  syncedUserId?: string;
  // Transient: holds a bani about to be added via AddToPothiModal. The
  // modal switches into "bani mode" when this is non-null; cleared on
  // close. Lives on pothi (which is persisted) but resets on every
  // modal close so a reload never resurrects a stale staged bani.
  stagedBani: PothiBani | null;
}

const initialState: PothiState = {
  folders: [],
  stagedBani: null,
};

const now = () => Date.now();

const findFolder = (state: PothiState, folderId: string) =>
  state.folders.find((f) => f.id === folderId);

// Pinned entries kept at the front, each group's relative order preserved.
const pinnedFirst = <T extends { pinned?: boolean }>(arr: T[]): T[] => [
  ...arr.filter((x) => x.pinned),
  ...arr.filter((x) => !x.pinned),
];

const pothiSlice = createSlice({
  name: 'pothi',
  initialState,
  reducers: {
    addPothiFolder: {
      reducer(state, action: PayloadAction<{ id: string; name: string }>) {
        const ts = now();
        state.folders.push({
          id: action.payload.id,
          name: action.payload.name,
          source: 'mypothi',
          items: [],
          createdAt: ts,
          updatedAt: ts,
          isPublic: false,
          // New here, not yet on the server. Cleared once a sync/save confirms it.
          unsynced: true,
        });
      },
      // Callers can pass `name` and get an auto-generated id, or
      // `{ id, name }` if they need to know the id up front (e.g. to
      // dispatch a follow-up addItem against it in the same handler).
      prepare(input: string | { id?: string; name: string }) {
        const name = typeof input === 'string' ? input : input.name;
        const id =
          typeof input === 'object' && input.id
            ? input.id
            : newId();
        return { payload: { id, name } };
      },
    },
    removePothiFolder(state, action: PayloadAction<string>) {
      state.folders = state.folders.filter((f) => f.id !== action.payload);
    },
    renamePothiFolder(
      state,
      action: PayloadAction<{ folderId: string; name: string }>,
    ) {
      const folder = findFolder(state, action.payload.folderId);
      if (!folder) return;
      folder.name = action.payload.name;
      folder.updatedAt = now();
    },
    setPothiFolderPublic(
      state,
      action: PayloadAction<{ folderId: string; isPublic: boolean }>,
    ) {
      const folder = findFolder(state, action.payload.folderId);
      if (!folder) return;
      folder.isPublic = action.payload.isPublic;
      folder.updatedAt = now();
    },
    addItemToPothiFolder: {
      reducer(
        state,
        action: PayloadAction<{ folderId: string; item: PothiItem }>,
      ) {
        const folder = findFolder(state, action.payload.folderId);
        if (!folder) return;
        const { item } = action.payload;
        // De-dup by stable identity: same shabadId+verseId pair, or
        // same baaniId. Drag order is preserved if the item is already
        // present (we just no-op).
        const dup = folder.items.some((existing) => {
          if (existing.type !== item.type) return false;
          if (existing.type === 'shabad' && item.type === 'shabad') {
            return (
              existing.shabadId === item.shabadId &&
              (existing.verseId ?? null) === (item.verseId ?? null)
            );
          }
          if (existing.type === 'bani' && item.type === 'bani') {
            return existing.baaniId === item.baaniId;
          }
          return false;
        });
        if (dup) return;
        // Added here, not yet on the server. Cleared once a sync/save confirms it.
        folder.items.push({ ...item, unsynced: true });
        folder.updatedAt = now();
      },
      // Caller passes the item without an id and gets a fresh UUID,
      // OR passes an id explicitly when an item identity is already
      // chosen at the call site.
      prepare(input: {
        folderId: string;
        item: Omit<PothiShabadItem, 'id'> | Omit<PothiBaniItem, 'id'> | PothiItem;
      }) {
        const item = ('id' in input.item && input.item.id)
          ? (input.item as PothiItem)
          : ({ ...input.item, id: newId() } as PothiItem);
        return { payload: { folderId: input.folderId, item } };
      },
    },
    removeItemFromPothiFolder(
      state,
      action: PayloadAction<{ folderId: string; itemId: string }>,
    ) {
      const folder = findFolder(state, action.payload.folderId);
      if (!folder) return;
      folder.items = folder.items.filter((i) => i.id !== action.payload.itemId);
      folder.updatedAt = now();
    },
    // Set/clear a custom display name for one item. An empty name clears it
    // (falls back to the item's title in the UI).
    renamePothiItem(
      state,
      action: PayloadAction<{ folderId: string; itemId: string; name: string }>,
    ) {
      const folder = findFolder(state, action.payload.folderId);
      if (!folder) return;
      const item = folder.items.find((i) => i.id === action.payload.itemId);
      if (!item) return;
      const trimmed = action.payload.name.trim();
      if (trimmed) item.name = trimmed;
      else delete item.name;
      folder.updatedAt = now();
    },
    // Pin/unpin an item; pinned items are kept at the front of `items` so they
    // lead the list, the reader, and the TOC (all share this order).
    togglePothiItemPin(
      state,
      action: PayloadAction<{ folderId: string; itemId: string }>,
    ) {
      const folder = findFolder(state, action.payload.folderId);
      if (!folder) return;
      const item = folder.items.find((i) => i.id === action.payload.itemId);
      if (!item) return;
      if (item.pinned) delete item.pinned;
      else item.pinned = true;
      folder.items = pinnedFirst(folder.items);
      folder.updatedAt = now();
    },
    reorderItemsInPothiFolder(
      state,
      action: PayloadAction<{ folderId: string; itemIds: string[] }>,
    ) {
      const folder = findFolder(state, action.payload.folderId);
      if (!folder) return;
      // Rebuild in the supplied order; anything missing from the list
      // is appended in its original order so we never drop data.
      const byId = new Map(folder.items.map((i) => [i.id, i] as const));
      const reordered: PothiItem[] = [];
      for (const id of action.payload.itemIds) {
        const item = byId.get(id);
        if (item) {
          reordered.push(item);
          byId.delete(id);
        }
      }
      for (const item of byId.values()) reordered.push(item);
      // Keep pinned items at the front regardless of where they were dropped.
      folder.items = pinnedFirst(reordered);
      folder.updatedAt = now();
    },
    reorderPothiFolders(state, action: PayloadAction<string[]>) {
      const byId = new Map(state.folders.map((f) => [f.id, f] as const));
      const reordered: PothiFolder[] = [];
      for (const id of action.payload) {
        const f = byId.get(id);
        if (f) {
          reordered.push(f);
          byId.delete(id);
        }
      }
      for (const f of byId.values()) reordered.push(f);
      // Pinned folders stay at the front regardless of where they were dropped.
      const finalOrder = pinnedFirst(reordered);
      // Bump updatedAt on folders whose position changed so the server's
      // per-folder last-write-wins sync applies the new order (stored as each
      // folder's `position`); without a timestamp bump LWW skips the reorder.
      const ts = now();
      finalOrder.forEach((f, index) => {
        if (state.folders[index]?.id !== f.id) {
          f.updatedAt = ts;
        }
      });
      state.folders = finalOrder;
    },
    // Pin/unpin a whole folder; pinned folders are kept at the front of the
    // list so they show first.
    togglePothiFolderPin(state, action: PayloadAction<string>) {
      const folder = findFolder(state, action.payload);
      if (!folder) return;
      if (folder.pinned) delete folder.pinned;
      else folder.pinned = true;
      folder.updatedAt = now();
      state.folders = pinnedFirst(state.folders);
    },
    setStagedBani(state, action: PayloadAction<PothiBani | null>) {
      state.stagedBani = action.payload;
    },
    // Set after a server sync so share links can be built. Kept separate
    // from hydratePothi so it survives the empty-server branch (user has
    // no synced mypothi folders yet) and any later folder mutations.
    setPothiOwnerId(state, action: PayloadAction<string>) {
      state.ownerId = action.payload;
    },
    // Insert an already-built folder — e.g. a clone just saved from a
    // public share link — so the reader page finds it immediately instead
    // of waiting for the next server resync. Dedupes by id so a later sync
    // merge never doubles it.
    addClonedPothiFolder(state, action: PayloadAction<PothiFolder>) {
      if (state.folders.some((f) => f.id === action.payload.id)) return;
      state.folders.unshift(action.payload);
    },
    hydratePothi(_state, action: PayloadAction<PothiState>) {
      return action.payload;
    },
    // Mark the given folders AND their listed items as confirmed-synced (clears
    // `unsynced`). Called after a successful sync/save with the exact folder +
    // item ids that round-tripped, so anything created during an in-flight push
    // (not in the payload) keeps `unsynced: true` and isn't lost.
    markPothiSynced(state, action: PayloadAction<{ id: string; itemIds: string[] }[]>) {
      const byId = new Map(action.payload.map((e) => [e.id, new Set(e.itemIds)]));
      for (const f of state.folders) {
        const itemIds = byId.get(f.id);
        if (!itemIds) continue;
        f.unsynced = false;
        for (const item of f.items) {
          if (itemIds.has(item.id)) item.unsynced = false;
        }
      }
    },
    // Clear all pothi state — dispatched on logout so the next user's sync
    // doesn't merge/leak the previous user's folders (logout only drops the
    // session token, not this persisted slice).
    resetPothi() {
      return { folders: [], stagedBani: null };
    },
  },
});

export const {
  addPothiFolder,
  removePothiFolder,
  renamePothiFolder,
  setPothiFolderPublic,
  addItemToPothiFolder,
  removeItemFromPothiFolder,
  renamePothiItem,
  togglePothiItemPin,
  togglePothiFolderPin,
  reorderItemsInPothiFolder,
  reorderPothiFolders,
  setStagedBani,
  setPothiOwnerId,
  addClonedPothiFolder,
  hydratePothi,
  markPothiSynced,
  resetPothi,
} = pothiSlice.actions;

export default pothiSlice.reducer;
