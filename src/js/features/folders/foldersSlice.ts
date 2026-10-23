import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { newId } from '@/util/misc/new-id';

// --- Item types ------------------------------------------------------
//
// Folders are now a unified shape between Sundar Gutka and MyPothi.
// SG folders live in THIS slice and are always `source: 'sundar-gutka'`
// with `bani`-only items. MyPothi folders live in `state.pothi.folders`
// (see pothiSlice) and can carry shabad OR bani items.

export interface BaniItem {
  id: string;
  type: 'bani';
  baaniId: number;
  title: string;
  /** Optional user-set custom name; overrides `title` in the UI. */
  name?: string;
  /** Cached opening-verses snippet (unicode); shown in the list w/o a fetch. */
  preview?: string;
  /** Pinned to the top (MyPothi only; typed here for the shared unified list). */
  pinned?: boolean;
  /** Not yet confirmed-synced to the server (set on local create, cleared by
   *  `markFoldersSynced`). Lets the merge tell a fresh offline item from one
   *  deleted on another device. */
  unsynced?: boolean;
}

// Reserved for cross-source rendering — SG folders themselves never
// hold shabad items, but consumer code that walks a unified list (e.g.
// the MyPothi page showing SG folders too) types items as the union.
export interface ShabadItem {
  id: string;
  type: 'shabad';
  shabadId: number;
  verseId?: number;
  title: string;
  /** Optional user-set custom name; overrides `title` in the UI. */
  name?: string;
  /** Cached opening-verses snippet (unicode); shown in the list w/o a fetch. */
  preview?: string;
  /** Pinned to the top (MyPothi only; typed here for the shared unified list). */
  pinned?: boolean;
  /** Not yet confirmed-synced to the server (see BaniItem.unsynced). */
  unsynced?: boolean;
}

export type FolderItem = ShabadItem | BaniItem;

export type FolderSource = 'sundar-gutka' | 'mypothi';

export interface Folder {
  id: string;
  name: string;
  source: FolderSource;
  items: FolderItem[];
  /** ms epoch, client-stamped at create/edit time. */
  createdAt: number;
  updatedAt: number;
  /** Sharing flag — only meaningful for `source: 'mypothi'` folders.
   *  SG folders cannot be public (server rejects with 400). Optional
   *  so legacy rows hydrate cleanly with `undefined`. */
  isPublic?: boolean;
  /** Pinned to the top (MyPothi only; typed here for the shared unified list). */
  pinned?: boolean;
  /** Not yet confirmed-synced to the server (set on local create, cleared by
   *  `markFoldersSynced`). Lets `mergeFolders` distinguish a fresh offline
   *  folder (keep & push) from one deleted on another device (drop) — without
   *  it every server-removed folder was resurrected on the next sync. */
  unsynced?: boolean;
}

export interface FoldersState {
  folders: Folder[];
  /** Owner's khalis-user-store user id, surfaced by `GET /folders`. Needed
   *  to build public share links, which are keyed by (ownerId, folderId).
   *  Optional — absent until the first server sync. */
  ownerId?: string;
  /** The user this persisted state belongs to (their `nameID`), stamped on each
   *  sync. Compared on the next sync; a mismatch means a different account is
   *  signed in (or the session expired and someone else logged in) → reset
   *  before merging, so a previous user's folders can't leak in. */
  syncedUserId?: string;
}

const initialState: FoldersState = {
  folders: [],
};

const now = () => Date.now();

const findFolder = (state: FoldersState, folderId: string) =>
  state.folders.find((f) => f.id === folderId);

const foldersSlice = createSlice({
  name: 'folders',
  initialState,
  reducers: {
    addFolder: {
      reducer(state, action: PayloadAction<{ id: string; name: string }>) {
        const ts = now();
        state.folders.push({
          id: action.payload.id,
          name: action.payload.name,
          source: 'sundar-gutka',
          items: [],
          createdAt: ts,
          updatedAt: ts,
          // Fresh, not-yet-synced — so a later remote delete is a delete, not
          // a resurrection (see mergeFolders).
          unsynced: true,
        });
      },
      prepare(name: string) {
        return { payload: { id: newId(), name } };
      },
    },
    removeFolder(state, action: PayloadAction<string>) {
      state.folders = state.folders.filter((f) => f.id !== action.payload);
    },
    renameFolder(
      state,
      action: PayloadAction<{ folderId: string; name: string }>,
    ) {
      const folder = findFolder(state, action.payload.folderId);
      if (!folder) return;
      folder.name = action.payload.name;
      folder.updatedAt = now();
    },
    addBaaniToFolder: {
      reducer(
        state,
        action: PayloadAction<{
          folderId: string;
          item: BaniItem;
        }>,
      ) {
        const folder = findFolder(state, action.payload.folderId);
        if (!folder) return;
        // De-dup by baaniId — same as the server's silent dedup rule.
        const dup = folder.items.some(
          (i) => i.type === 'bani' && i.baaniId === action.payload.item.baaniId,
        );
        if (dup) return;
        // Mark unsynced so a later remote delete of this item drops it instead
        // of resurrecting it on the next merge.
        folder.items.push({ ...action.payload.item, unsynced: true });
        folder.updatedAt = now();
      },
      prepare(input: {
        folderId: string;
        baaniId: number;
        title: string;
        preview?: string;
      }) {
        return {
          payload: {
            folderId: input.folderId,
            item: {
              id: newId(),
              type: 'bani' as const,
              baaniId: input.baaniId,
              title: input.title,
              ...(input.preview ? { preview: input.preview } : {}),
            },
          },
        };
      },
    },
    removeBaaniFromFolder(
      state,
      action: PayloadAction<{ folderId: string; baaniId: number }>,
    ) {
      const folder = findFolder(state, action.payload.folderId);
      if (!folder) return;
      folder.items = folder.items.filter(
        (i) => !(i.type === 'bani' && i.baaniId === action.payload.baaniId),
      );
      folder.updatedAt = now();
    },
    // Set/clear a custom display name for one item. An empty name clears it
    // (falls back to the item's title in the UI).
    renameFolderItem(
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
    reorderItemsInFolder(
      state,
      action: PayloadAction<{ folderId: string; itemIds: string[] }>,
    ) {
      const folder = findFolder(state, action.payload.folderId);
      if (!folder) return;
      const byId = new Map(folder.items.map((i) => [i.id, i] as const));
      const reordered: FolderItem[] = [];
      for (const id of action.payload.itemIds) {
        const item = byId.get(id);
        if (item) {
          reordered.push(item);
          byId.delete(id);
        }
      }
      // Anything missing from the supplied order is appended in its
      // original position so we never drop data.
      for (const item of byId.values()) reordered.push(item);
      folder.items = reordered;
      folder.updatedAt = now();
    },
    reorderFolders(state, action: PayloadAction<string[]>) {
      const byId = new Map(state.folders.map((f) => [f.id, f] as const));
      const reordered: Folder[] = [];
      for (const id of action.payload) {
        const f = byId.get(id);
        if (f) {
          reordered.push(f);
          byId.delete(id);
        }
      }
      for (const f of byId.values()) reordered.push(f);
      // Bump updatedAt on every folder whose position actually changed, so the
      // server's per-folder last-write-wins sync applies the new order (order is
      // stored as each folder's `position`; without a timestamp bump LWW would
      // skip the reorder as "not newer"). Ties are broken to the same instant.
      const ts = now();
      reordered.forEach((f, index) => {
        if (state.folders[index]?.id !== f.id) {
          f.updatedAt = ts;
        }
      });
      state.folders = reordered;
    },
    // Public sharing applies to folders of any source — SG folders are
    // shareable via their link just like mypothi ones. Mirrors
    // pothiSlice's setPothiFolderPublic. Bumping updatedAt trips the sync.
    setFolderPublic(
      state,
      action: PayloadAction<{ folderId: string; isPublic: boolean }>,
    ) {
      const folder = findFolder(state, action.payload.folderId);
      if (!folder) return;
      folder.isPublic = action.payload.isPublic;
      folder.updatedAt = now();
    },
    hydrateFolders(_state, action: PayloadAction<FoldersState>) {
      return action.payload;
    },
    // Clear the `unsynced` flag on folders/items the server now reflects
    // (called after a successful sync/save with the exact folder + item ids).
    // Anything not in the payload keeps `unsynced: true` and isn't lost. Once
    // cleared, a later remote delete is treated as a delete (dropped by the
    // merge), not a fresh offline folder (resurrected).
    markFoldersSynced(
      state,
      action: PayloadAction<{ id: string; itemIds: string[] }[]>,
    ) {
      const byId = new Map(
        action.payload.map((f) => [f.id, new Set(f.itemIds)] as const),
      );
      for (const folder of state.folders) {
        const itemIds = byId.get(folder.id);
        if (!itemIds) continue;
        folder.unsynced = false;
        for (const item of folder.items) {
          if (itemIds.has(item.id)) item.unsynced = false;
        }
      }
    },
    // Clear all folder state — dispatched when a different account signs in (or
    // on logout) so the next user's sync doesn't merge/leak the previous user's
    // folders (a session ending drops only the token, not this persisted slice).
    resetFolders() {
      return { folders: [] };
    },
    // Stamp the account this state belongs to (set after a successful sync).
    setFoldersSyncedUser(state, action: PayloadAction<string>) {
      state.syncedUserId = action.payload;
    },
  },
});

export const {
  addFolder,
  removeFolder,
  renameFolder,
  addBaaniToFolder,
  removeBaaniFromFolder,
  renameFolderItem,
  reorderItemsInFolder,
  reorderFolders,
  setFolderPublic,
  hydrateFolders,
  markFoldersSynced,
  resetFolders,
  setFoldersSyncedUser,
} = foldersSlice.actions;

export default foldersSlice.reducer;
