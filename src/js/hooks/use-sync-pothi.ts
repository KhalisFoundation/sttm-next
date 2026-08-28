import { useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useGetUser } from './use-get-user';
import { saveFolders } from '@/util/folders-api';
import { getSharedFolders } from './folders-sync-cache';
import { consumeFolderSaveSkip } from './folders-sync-control';
import {
  hydratePothi,
  setPothiOwnerId,
  PothiFolder,
  PothiItem,
  PothiState,
} from '@/features/pothi/pothiSlice';
import type { Folder, FolderItem } from '@/features/folders/foldersSlice';
import { IUser } from '@/types/user';
import { trackEvent, ACTIONS } from '@/util/analytics';

const DEBOUNCE_MS = 500;

// Mirrors the server-side validation so we drop known-bad payloads
// before they round-trip. Numbers match the v2.0.0 backend.
const MAX_FOLDERS = 50;
const MAX_ITEMS_PER_FOLDER = 500;
const MAX_NAME_LEN = 50;
const MAX_ID_LEN = 64;
const MAX_TITLE_LEN = 200;
const MAX_PAYLOAD_BYTES = 256 * 1024;

// Stable per-item identity for the union-merge. Mirrors the server's
// silent-dedup rules: shabad items key on (shabadId, verseId);
// bani items key on baaniId.
function itemKey(item: PothiItem): string {
  if (item.type === 'shabad') return `s:${item.shabadId}:${item.verseId ?? ''}`;
  return `b:${item.baaniId}`;
}

function isValidItem(item: any): item is PothiItem {
  if (!item || typeof item.id !== 'string') return false;
  if (item.id.length < 1 || item.id.length > MAX_ID_LEN) return false;
  if (typeof item.title !== 'string') return false;
  if (item.title.length < 1 || item.title.length > MAX_TITLE_LEN) return false;
  if (item.type === 'shabad') {
    if (!Number.isInteger(item.shabadId) || item.shabadId <= 0) return false;
    if (item.verseId != null && (!Number.isInteger(item.verseId) || item.verseId <= 0)) return false;
    return true;
  }
  if (item.type === 'bani') {
    if (!Number.isInteger(item.baaniId) || item.baaniId <= 0) return false;
    return true;
  }
  return false;
}

function isValidPothiState(state: PothiState): boolean {
  if (!Array.isArray(state.folders)) return false;
  if (state.folders.length > MAX_FOLDERS) return false;
  for (const f of state.folders) {
    if (!f || typeof f.id !== 'string') return false;
    if (f.id.length < 1 || f.id.length > MAX_ID_LEN) return false;
    const name = (f.name ?? '').trim();
    if (name.length < 1 || name.length > MAX_NAME_LEN) return false;
    if (f.source !== 'mypothi') return false;
    if (!Array.isArray(f.items)) return false;
    if (f.items.length > MAX_ITEMS_PER_FOLDER) return false;
    for (const item of f.items) {
      if (!isValidItem(item)) return false;
    }
    if (typeof f.createdAt !== 'number' || f.createdAt < 0) return false;
    if (typeof f.updatedAt !== 'number' || f.updatedAt < f.createdAt) return false;
  }
  try {
    if (JSON.stringify(state.folders).length > MAX_PAYLOAD_BYTES) return false;
  } catch {
    return false;
  }
  return true;
}

export function isSamePothiState(a: PothiState, b: PothiState): boolean {
  if (a.folders.length !== b.folders.length) return false;
  for (let i = 0; i < a.folders.length; i++) {
    const x = a.folders[i];
    const y = b.folders[i];
    if (x.id !== y.id || x.name !== y.name) return false;
    // `isPublic` flips drive a PUT even with no other folder change,
    // so include it in the equality check.
    if ((x.isPublic ?? false) !== (y.isPublic ?? false)) return false;
    // Same for a folder-level pin toggle.
    if ((x.pinned ?? false) !== (y.pinned ?? false)) return false;
    if (x.items.length !== y.items.length) return false;
    for (let j = 0; j < x.items.length; j++) {
      if (itemKey(x.items[j]) !== itemKey(y.items[j])) return false;
      // A pin toggle can leave array order unchanged (e.g. the first item),
      // so compare the flag explicitly to still trigger a save.
      if (!!x.items[j].pinned !== !!y.items[j].pinned) return false;
    }
  }
  return true;
}

// Convert FolderItem (foldersSlice union) → PothiItem (pothiSlice union).
// Same structural shape; the two types only diverge by which slice
// declares them. Cast keeps the boundaries clean.
const toPothiFolder = (f: Folder): PothiFolder => {
  const out: PothiFolder = {
    id: f.id,
    name: f.name,
    source: 'mypothi',
    items: f.items as unknown as PothiItem[],
    createdAt: f.createdAt,
    updatedAt: f.updatedAt,
  };
  // Carry `isPublic` only when the server actually surfaced it, so we
  // don't fabricate a false where the field never existed.
  if (typeof f.isPublic === 'boolean') {
    out.isPublic = f.isPublic;
  }
  return out;
};

export function mergePothi(server: PothiState, local: PothiState): PothiState {
  const merged: PothiFolder[] = server.folders.map((f) => ({
    ...f,
    items: [...(f.items ?? [])],
  }));

  const byId = new Map<string, PothiFolder>();
  const byName = new Map<string, PothiFolder>();
  for (const f of merged) {
    byId.set(f.id, f);
    byName.set(f.name.trim().toLowerCase(), f);
  }

  for (const localFolder of local.folders) {
    const match =
      byId.get(localFolder.id) ?? byName.get((localFolder.name ?? '').trim().toLowerCase());

    if (match) {
      const serverByKey = new Map(match.items.map((it) => [itemKey(it), it] as const));
      for (const item of localFolder.items ?? []) {
        const key = itemKey(item);
        const existing = serverByKey.get(key);
        if (existing) {
          // Carry a local (not-yet-synced) pin onto the server copy.
          if (item.pinned) existing.pinned = true;
        } else {
          match.items.push(item);
          serverByKey.set(key, item);
        }
      }
      // Keep pinned items at the front after merging.
      match.items = [
        ...match.items.filter((i) => i.pinned),
        ...match.items.filter((i) => !i.pinned),
      ];
      // Server `isPublic` wins on initial-sync conflict — sharing
      // status is owned by the server, not a draft on the device.
      match.isPublic = match.isPublic ?? localFolder.isPublic ?? false;
      // Carry a local (not-yet-synced) folder pin onto the server copy.
      if (localFolder.pinned) match.pinned = true;
    } else {
      const copy: PothiFolder = {
        ...localFolder,
        items: [...(localFolder.items ?? [])],
      };
      merged.push(copy);
      byId.set(copy.id, copy);
      byName.set(copy.name.trim().toLowerCase(), copy);
    }
  }

  // Pinned folders lead the list after merging.
  const orderedFolders = [
    ...merged.filter((f) => f.pinned),
    ...merged.filter((f) => !f.pinned),
  ];
  return { folders: orderedFolders, stagedBani: server.stagedBani ?? null };
}

export function useSyncPothi() {
  const dispatch = useDispatch();
  const { user } = useGetUser<IUser>();
  const pothi = useSelector(
    (state: { pothi?: PothiState }) => state.pothi,
  ) as PothiState | undefined;
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialSyncDone = useRef(false);

  // On user login: fetch from server, filter to mypothi, merge.
  useEffect(() => {
    if (!user?.nameID) {
      initialSyncDone.current = false;
      return;
    }

    let cancelled = false;
    const localState: PothiState = pothi ?? { folders: [], stagedBani: null };

    (async () => {
      try {
        const allServerState = await getSharedFolders();

        if (cancelled) return;

        // Capture the owner id regardless of which branch runs below, so
        // public share links can be built even when the user has no synced
        // mypothi folders yet. Dispatched after any hydratePothi (which
        // replaces the whole state) so it isn't clobbered.
        const ownerId = allServerState?.ownerId;

        const serverState: PothiState | null =
          allServerState == null
            ? null
            : {
                folders: allServerState.folders
                  .filter((f) => f.source === 'mypothi')
                  .map(toPothiFolder),
                // stagedBani is purely UI state; never lives server-side.
                stagedBani: null,
              };

        // Treat "no MyPothi folders on server" the same as a 404 — the
        // user may have SG folders saved but no MyPothi ones yet.
        if (!serverState || serverState.folders.length === 0) {
          if (
            localState.folders.length > 0 &&
            isValidPothiState(localState)
          ) {
            await saveFolders(
              'mypothi',
              localState.folders.map((f) => ({
                ...f,
                source: 'mypothi',
                items: f.items as unknown as FolderItem[],
                isPublic: f.isPublic ?? false,
              })),
            );
          }
        } else {
          const merged = mergePothi(serverState, localState);
          dispatch(hydratePothi(merged));
          const localOnly = merged.folders.length - serverState.folders.length;
          if (localOnly > 0) {
            trackEvent(ACTIONS.FOLDERS_SYNC_MERGED_LOCAL_ONLY, { source: 'pothi', count: localOnly });
          }
          if (
            !isSamePothiState(merged, serverState) &&
            isValidPothiState(merged)
          ) {
            await saveFolders(
              'mypothi',
              merged.folders.map((f) => ({
                ...f,
                source: 'mypothi',
                items: f.items as unknown as FolderItem[],
              })),
            );
          }
        }
        if (ownerId) {
          dispatch(setPothiOwnerId(ownerId));
        }
        trackEvent(ACTIONS.POTHI_SYNC_SUCCEEDED, { type: 'initial' });
      } catch (err) {
        console.error('Failed to sync pothi:', err);
        // Was FOLDERS_SYNC_FAILED with the raw err.message (free text) in the label.
        trackEvent(ACTIONS.POTHI_SYNC_FAILED, { type: 'initial', reason: (err as Error)?.name ?? 'error' });
      } finally {
        if (!cancelled) {
          initialSyncDone.current = true;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.nameID]);

  // On pothi.folders changes: debounced PUT.
  useEffect(() => {
    if (!user?.nameID || !initialSyncDone.current) return;

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // A targeted op (e.g. delete-one-folder) already synced this change to the
    // server, so skip the redundant whole-source replace it would trigger.
    if (consumeFolderSaveSkip('mypothi')) return;

    const snapshot: PothiState = pothi ?? { folders: [], stagedBani: null };
    if (!isValidPothiState(snapshot)) {
      trackEvent(ACTIONS.POTHI_SYNC_FAILED, { type: 'save', reason: 'invalid_payload' });
      return;
    }

    debounceRef.current = setTimeout(() => {
      saveFolders(
        'mypothi',
        snapshot.folders.map((f) => ({
          ...f,
          source: 'mypothi',
          items: f.items as unknown as FolderItem[],
        })),
      )
        .then(() => {
          trackEvent(ACTIONS.POTHI_SYNC_SUCCEEDED, { type: 'save' });
        })
        .catch((err) => {
          console.error('Failed to save pothi:', err);
          trackEvent(ACTIONS.POTHI_SYNC_FAILED, { type: 'save', reason: (err as Error)?.name ?? 'error' });
        });
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
    // We only want to debounce on folder changes; stagedBani is UI
    // transient and shouldn't trigger a PUT.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pothi?.folders, user?.nameID]);
}
