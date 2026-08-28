'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useDispatch, useSelector } from 'react-redux';
import { useAppSelector } from '@/features/store/hooks';
import {
  Badge,
  DraggableList,
  Icon,
  PopupMenu,
  PrimaryButton,
} from '@sikhi-ui/core';
import type { DraggableListItem } from '@sikhi-ui/core';
import { NameInputDialog, ConfirmDeleteDialog } from './dialogs';
import { PothiItemPreview } from './PothiItemPreview';

import { ROUTES } from '@/routes';
import {
  addPothiFolder,
  removeItemFromPothiFolder,
  removePothiFolder,
  renamePothiFolder,
  renamePothiItem,
  togglePothiItemPin,
  togglePothiFolderPin,
  reorderItemsInPothiFolder,
  reorderPothiFolders,
  setPothiFolderPublic,
} from '@/features/pothi/pothiSlice';
import { showToast, copyToClipboard } from '@/util';
import { trackEvent, ACTIONS } from '@/util/analytics';
import type { PothiFolder, PothiItem } from '@/features/pothi/pothiSlice';
import {
  removeFolder as removeSgFolder,
  removeBaaniFromFolder,
  renameFolder as renameSgFolder,
  renameFolderItem as renameSgFolderItem,
  reorderItemsInFolder as reorderSgItemsInFolder,
  reorderFolders as reorderSgFolders,
  setFolderPublic as setSgFolderPublic,
} from '@/features/folders/foldersSlice';
import type { Folder as SgFolder, FoldersState, FolderSource } from '@/features/folders/foldersSlice';
import { useSyncFolders } from '@/hooks/use-sync-folders';
import { useSyncPothi } from '@/hooks/use-sync-pothi';
import { deleteFolder } from '@/util/folders-api';
import { skipNextFolderSave } from '@/hooks/folders-sync-control';
import { useGetUser } from '@/hooks';
import { IUser } from '@/types/user';

// Unified row for MyPothi's mixed-source list. SG folders use
// `source: 'sundar-gutka'`; MyPothi folders use `source: 'mypothi'`.
// PothiFolder's typed `source: 'mypothi'` literal lines up with SgFolder's
// `source: FolderSource`, so the union resolves cleanly.
type UnifiedFolder = SgFolder | PothiFolder;

const formatDate = (ts: number) => {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
};

const itemHref = (item: PothiItem | SgFolder['items'][number]) => {
  // Banis open in the Sundar Gutka reader; its route accepts the baaniId
  // directly (baaniNameToIdMapper matches on id as well as name).
  if (item.type === 'bani') {
    return `${ROUTES.SUNDAR_GUTKA}/${item.baaniId}`;
  }
  return item.verseId
    ? `${ROUTES.SHABAD}?id=${item.shabadId}&highlight=${item.verseId}`
    : `${ROUTES.SHABAD}?id=${item.shabadId}`;
};

const MyPothi: React.FC = () => {
  const dispatch = useDispatch();
  // Mount both syncs here — the page lists folders from BOTH sources,
  // and the user can mutate either from this view. Each hook scopes
  // its PUT to its own `source`, so there's no overlap or race.
  useSyncFolders();
  useSyncPothi();
  const pothiFolders = useAppSelector(
    (state) => (state.pothi?.folders ?? []) as PothiFolder[],
  );
  const sgFolders = useSelector(
    (state: { folders?: FoldersState }) => state.folders?.folders ?? [],
  );
  // Public sharing requires a signed-in owner: the share link is keyed by
  // the server-assigned owner id, which only exists once the user's pothis
  // are synced. Logged-out users get no share controls.
  const { user } = useGetUser<IUser>();
  const isSignedIn = !!user?.nameID;
  const pothiOwnerId = useAppSelector(
    (state) => state.pothi?.ownerId as string | undefined,
  );
  // Mixed inline: MyPothi folders first (the page's "owned" content),
  // then SG folders appended so the user has one combined view.
  const folders: UnifiedFolder[] = React.useMemo(
    () => [...pothiFolders, ...sgFolders],
    [pothiFolders, sgFolders],
  );

  const [isCreateOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  // Track the folder pending deletion so we can confirm via Dialog
  // instead of the browser's native confirm() prompt.
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const pendingDeleteFolder = pendingDeleteId
    ? folders.find((f) => f.id === pendingDeleteId)
    : null;

  // Rename flow — same dialog convention as the delete-confirm above
  // and the create-folder prompt below.
  const [pendingRenameId, setPendingRenameId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const pendingRenameFolder = pendingRenameId
    ? folders.find((f) => f.id === pendingRenameId)
    : null;

  const openRename = (folder: UnifiedFolder) => {
    setRenameDraft(folder.name);
    setPendingRenameId(folder.id);
  };

  const confirmDelete = () => {
    if (!pendingDeleteId || !pendingDeleteFolder) return;
    const { source } = pendingDeleteFolder;
    const id = pendingDeleteId;
    setPendingDeleteId(null);

    // Signed-in: delete just this folder on the server and suppress the
    // whole-source re-upload the Redux removal would otherwise trigger.
    // (Logged-out pothis are local-only, so no server call.)
    if (isSignedIn) {
      skipNextFolderSave(source);
      deleteFolder(id).catch((err) => {
        console.error('Failed to delete folder:', err);
      });
    }

    if (source === 'sundar-gutka') {
      dispatch(removeSgFolder(id));
    } else {
      dispatch(removePothiFolder(id));
    }
    trackEvent(ACTIONS.POTHI_REMOVED, { source });
  };

  const confirmRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingRenameId || !pendingRenameFolder) return;
    const trimmed = renameDraft.trim();
    if (!trimmed || trimmed === pendingRenameFolder.name) {
      setPendingRenameId(null);
      return;
    }
    if (pendingRenameFolder.source === 'sundar-gutka') {
      dispatch(renameSgFolder({ folderId: pendingRenameId, name: trimmed }));
    } else {
      dispatch(renamePothiFolder({ folderId: pendingRenameId, name: trimmed }));
    }
    trackEvent(ACTIONS.POTHI_RENAMED, { source: pendingRenameFolder.source });
    setPendingRenameId(null);
  };

  // Per-item custom-name flow — same dialog convention as folder rename.
  // Tracks which item (and its owning folder/source) is being renamed.
  const [pendingItemRename, setPendingItemRename] = useState<{
    folderId: string;
    itemId: string;
    source: FolderSource;
  } | null>(null);
  const [itemNameDraft, setItemNameDraft] = useState('');

  const openItemRename = (folder: UnifiedFolder, item: UnifiedFolder['items'][number]) => {
    setItemNameDraft(item.name ?? '');
    setPendingItemRename({
      folderId: folder.id,
      itemId: item.id,
      source: folder.source,
    });
  };

  const confirmItemRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingItemRename) return;
    const { folderId, itemId, source } = pendingItemRename;
    const name = itemNameDraft.trim();
    dispatch(
      source === 'sundar-gutka'
        ? renameSgFolderItem({ folderId, itemId, name })
        : renamePothiItem({ folderId, itemId, name }),
    );
    setPendingItemRename(null);
  };

  // --- Sharing -------------------------------------------------------
  // `isPublic` rides the existing /folders PUT (toggling it bumps
  // updatedAt, which trips the sync). Folders of either source are
  // shareable; each source's flag lives in its own slice.
  const handleToggleShare = (folder: UnifiedFolder) => {
    // Guard the action too, not just the menu — public sharing is a
    // signed-in-only capability.
    if (!isSignedIn) {
      showToast('Sign in to share a Pothi publicly.');
      return;
    }
    const next = !(folder.isPublic ?? false);
    dispatch(
      folder.source === 'mypothi'
        ? setPothiFolderPublic({ folderId: folder.id, isPublic: next })
        : setSgFolderPublic({ folderId: folder.id, isPublic: next }),
    );
    showToast(
      next
        ? 'Pothi is now public. Anyone with the link can read it.'
        : 'Sharing turned off. The link will stop working.',
    );
  };

  // Share links are keyed by (ownerId, folderId) — folder ids are only
  // unique per user, so the public route needs both segments.
  const buildShareUrl = (ownerId: string, folderId: string) => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${ROUTES.PUBLIC_POTHI}/${ownerId}/${folderId}`;
  };

  const handleCopyShareLink = async (folder: UnifiedFolder) => {
    if (!pothiOwnerId) {
      // ownerId lands on the first server sync; until then we can't build
      // a working link.
      showToast('Still syncing your Pothis — try again in a moment.');
      return;
    }
    const url = buildShareUrl(pothiOwnerId, folder.id);
    try {
      await copyToClipboard(url);
      showToast('Link copied to clipboard.');
    } catch {
      showToast('Could not copy. Long-press the link to copy manually.');
    }
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    dispatch(addPothiFolder(trimmed));
    trackEvent(ACTIONS.POTHI_CREATED, {});
    setNewName('');
    setCreateOpen(false);
  };

  // Folder reorder is source-scoped — each slice owns its own order.
  // Reorder operations dispatched here only change the relative order
  // within a source; cross-source position (the "MyPothi above SG"
  // grouping) is enforced by the selector ordering above.
  const handleFolderReorder = (next: UnifiedFolder[]) => {
    const mypothiIds = next.filter((f) => f.source === 'mypothi').map((f) => f.id);
    const sgIds = next.filter((f) => f.source === 'sundar-gutka').map((f) => f.id);
    dispatch(reorderPothiFolders(mypothiIds));
    dispatch(reorderSgFolders(sgIds));
  };

  const renderItemsList = (folder: UnifiedFolder, items: UnifiedFolder['items']) => (
    <DraggableList<UnifiedFolder['items'][number] & DraggableListItem>
      items={items as (UnifiedFolder['items'][number] & DraggableListItem)[]}
      onReorder={(next) => {
        const itemIds = next.map((i) => i.id);
        if (folder.source === 'sundar-gutka') {
          dispatch(reorderSgItemsInFolder({ folderId: folder.id, itemIds }));
        } else {
          dispatch(reorderItemsInPothiFolder({ folderId: folder.id, itemIds }));
        }
      }}
      renderItem={(item, _i, dragProps) => {
        // Same split as the folder list — the wrapper carries the
        // sortable ref/transform, the small handle button owns the
        // listeners so taps on the link/remove still register. Drop the
        // library's grab cursor from the wrapper style so it only shows on
        // the handle (which sets its own cursor in CSS), not the whole row.
        const { style: dragStyle, ref, ...handleProps } = dragProps;
        const style = { ...dragStyle, cursor: undefined };
        const href = itemHref(item);
        return (
          <div
            ref={ref}
            style={style}
            className={`my-pothi__item${item.pinned ? ' my-pothi__item--pinned' : ''}`}
          >
            <PrimaryButton
              variant="plain"
              mode="icon"
              size="sm"
              className="my-pothi__item-handle"
              aria-label="Drag to reorder"
              {...(handleProps as React.HTMLAttributes<HTMLButtonElement>)}
            >
              <Icon name="drag" size={24} />
            </PrimaryButton>
            <span className={`my-pothi__item-badge my-pothi__item-badge--${item.type}`}>
              {item.type === 'shabad' ? 'Shabad' : 'Bani'}
            </span>
            {item.pinned && (
              <Icon name="pin-solid" className="my-pothi__item-pin sui-icon--sm" aria-label="Pinned" />
            )}
            <div className="my-pothi__item-main">
              {href ? (
                <Link href={href} className="my-pothi__item-title">
                  {item.name || item.title}
                </Link>
              ) : (
                <span className="my-pothi__item-title my-pothi__item-title--plain">
                  {item.name || item.title}
                </span>
              )}
              <PothiItemPreview item={item} />
            </div>
            <div onClick={(e) => e.stopPropagation()}>
              <PopupMenu
                placement="bottom-end"
                items={[
                  ...(folder.source !== 'sundar-gutka'
                    ? [
                      {
                        key: 'pin',
                        label: item.pinned ? 'Unpin' : 'Pin to top',
                        icon: (
                          <Icon
                            name={item.pinned ? 'pin-solid' : 'pin'}
                            className="sui-icon--sm"
                          />
                        ),
                        onClick: () =>
                          dispatch(
                            togglePothiItemPin({ folderId: folder.id, itemId: item.id }),
                          ),
                      },
                    ]
                    : []),
                  {
                    key: 'rename',
                    label: 'Set a custom name',
                    onClick: () => openItemRename(folder, item),
                  },
                  {
                    key: 'remove',
                    label: 'Remove from Pothi',
                    danger: true,
                    onClick: () => {
                      if (folder.source === 'sundar-gutka') {
                        // SG items are always banis; remove by baaniId.
                        if (item.type === 'bani') {
                          dispatch(
                            removeBaaniFromFolder({
                              folderId: folder.id,
                              baaniId: item.baaniId,
                            }),
                          );
                        }
                      } else {
                        dispatch(
                          removeItemFromPothiFolder({
                            folderId: folder.id,
                            itemId: item.id,
                          }),
                        );
                      }
                    },
                  },
                ]}
              >
                <PrimaryButton
                  variant="plain"
                  mode="icon"
                  size="sm"
                  aria-label="Item options"
                >
                  <Icon name="dots-vertical" className="sui-icon--base" />
                </PrimaryButton>
              </PopupMenu>
            </div>
          </div>
        );
      }}
    />
  );

  return (
    <div className="my-pothi">
      <header className="my-pothi__header">
        <div>
          <h1 className="my-pothi__title">My Pothi</h1>
          <p className="my-pothi__subtitle">
            Your personal collection of shabads and banis, organized into Pothis.
            Drag a Pothi to reorder, or drag items inside a Pothi to set reading order.
          </p>
        </div>
        <PrimaryButton
          variant="default"
          size="base"
          onClick={() => setCreateOpen(true)}
        >
          <Icon name="plus" size={18} />
          <span>New Pothi</span>
        </PrimaryButton>
      </header>

      {folders.length === 0 ? (
        <div className="my-pothi__empty">
          <h3>No Pothis yet</h3>
          <p>
            Create your first Pothi to start collecting shabads and banis you want
            to come back to.
          </p>
          <PrimaryButton
            variant="default"
            size="base"
            onClick={() => setCreateOpen(true)}
          >
            <Icon name="plus" size={18} />
            <span>Create your first Pothi</span>
          </PrimaryButton>
        </div>
      ) : (
        <DraggableList<UnifiedFolder & DraggableListItem>
          items={folders as (UnifiedFolder & DraggableListItem)[]}
          onReorder={handleFolderReorder}
          renderItem={(folder, _i, dragProps) => {
            // Defensive: legacy SG folders pre-v2 had `baaniIds: number[]`
            // (no `items`). The persist migration that converted those
            // is no longer in place, so we have to handle them inline.
            const items = folder.items ?? [];
            const shabadCount = items.filter((i) => i.type === 'shabad').length;
            const baniCount = items.length - shabadCount;
            const isExpanded = expandedIds.has(folder.id);
            // Drop the library's grab cursor from the wrapper so it only shows
            // on the drag handle (which sets its own cursor in CSS).
            const { style: dragStyle, ref, ...handleProps } = dragProps;
            const style = { ...dragStyle, cursor: undefined };
            return (
              <div
                ref={ref}
                style={style}
                className={`my-pothi__card${isExpanded ? ' my-pothi__card--expanded' : ''}${folder.pinned ? ' my-pothi__card--pinned' : ''}`}
              >
                <div
                  className="my-pothi__card-row"
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                  onClick={() => toggleExpanded(folder.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleExpanded(folder.id);
                    }
                  }}
                >
                  <PrimaryButton
                    variant="plain"
                    mode="icon"
                    size="sm"
                    className="my-pothi__drag-handle"
                    aria-label="Drag to reorder"
                    {...(handleProps as React.HTMLAttributes<HTMLButtonElement>)}
                    onClick={(e: React.MouseEvent) => e.stopPropagation()}
                  >
                    <Icon name="drag" size={24} />
                  </PrimaryButton>
                  <Icon
                    name={isExpanded ? 'chevron-down-solid' : 'chevron-right-solid'}
                    size={16}
                    className="my-pothi__card-chevron"
                  />
                  <div className="my-pothi__card-main">
                    <h3 className="my-pothi__card-title">
                      <span className="my-pothi__card-name">{folder.name}</span>
                      {folder.pinned && (
                        <Icon
                          name="pin-solid"
                          className="my-pothi__card-pin sui-icon--xs"
                          aria-label="Pinned"
                        />
                      )}
                    </h3>
                    <div className="my-pothi__card-meta">
                      {folder.source === 'sundar-gutka' && (
                        <>
                          <span className="my-pothi__source-pill">Sundar Gutka</span>
                          <span>·</span>
                        </>
                      )}
                      {folder.isPublic && (
                        <>
                          <Badge
                            size="xs"
                            shape="pill"
                            className="my-pothi__public-pill"
                          >
                            <Icon name="check" size={10} />
                            Public
                          </Badge>
                          <span>·</span>
                        </>
                      )}
                      {folder.source !== 'sundar-gutka' && (
                        <>
                          <span>{shabadCount} shabad{shabadCount === 1 ? '' : 's'}</span>
                          <span>·</span>
                        </>
                      )}
                      <span>{baniCount} bani{baniCount === 1 ? '' : 's'}</span>
                      <span>·</span>
                      <span>Updated {formatDate(folder.updatedAt)}</span>
                    </div>
                  </div>
                  {items.length > 0 ? (
                    <Link
                      href={`${ROUTES.MY_POTHI}/${folder.id}`}
                      aria-label={`Read everything in ${folder.name} continuously`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <PrimaryButton
                        variant="ghost"
                        size="sm"
                        rightIcon={<Icon name="arrow-right" size={14} />}
                      >
                        Open whole Pothi
                      </PrimaryButton>
                    </Link>
                  ) : (
                    <PrimaryButton
                      variant="ghost"
                      size="sm"
                      disabled
                      title="Add shabads or banis first to read them together"
                      rightIcon={<Icon name="arrow-right" size={14} />}
                      onClick={(e: React.MouseEvent) => e.stopPropagation()}
                    >
                      Open whole Pothi
                    </PrimaryButton>
                  )}
                  <div onClick={(e) => e.stopPropagation()}>
                    <PopupMenu
                      placement="bottom-end"
                      items={[
                        ...(folder.source !== 'sundar-gutka'
                          ? [
                            {
                              key: 'pin',
                              label: folder.pinned ? 'Unpin' : 'Pin to top',
                              icon: (
                                <Icon
                                  name={folder.pinned ? 'pin-solid' : 'pin'}
                                  className="sui-icon--sm"
                                />
                              ),
                              onClick: () =>
                                dispatch(togglePothiFolderPin(folder.id)),
                            },
                          ]
                          : []),
                        {
                          key: 'rename',
                          label: 'Rename',
                          onClick: () => openRename(folder),
                        },
                        // Sharing applies to folders of any source.
                        // Signed-in only: a public link needs the owner
                        // id, which only exists once folders are synced.
                        ...(isSignedIn
                          ? [
                            {
                              key: 'share',
                              label: folder.isPublic
                                ? 'Stop sharing'
                                : 'Share publicly',
                              onClick: () => handleToggleShare(folder),
                            },
                            ...(folder.isPublic
                              ? [
                                {
                                  key: 'copy-link',
                                  label: 'Copy link',
                                  onClick: () =>
                                    handleCopyShareLink(folder),
                                },
                              ]
                              : []),
                          ]
                          : []),
                        {
                          key: 'delete',
                          label: 'Delete',
                          danger: true,
                          onClick: () => setPendingDeleteId(folder.id),
                        },
                      ]}
                    >
                      <PrimaryButton
                        variant="plain"
                        mode="icon"
                        size="sm"
                        aria-label="Pothi options"
                      >
                        <Icon name="dots-vertical-circle" className="sui-icon--base" />
                      </PrimaryButton>
                    </PopupMenu>
                  </div>
                </div>

                {isExpanded && (
                  <div className="my-pothi__card-body">
                    {items.length === 0 ? (
                      <p className="my-pothi__empty-note">
                        Nothing here yet. Open any shabad and tap &quot;Add to Pothi&quot;,
                        or use &quot;+ Pothi&quot; on a Sundar Gutka bani.
                      </p>
                    ) : (
                      renderItemsList(folder, items)
                    )}
                  </div>
                )}
              </div>
            );
          }}
        />
      )}

      <NameInputDialog
        isOpen={isCreateOpen}
        title="New Pothi"
        label="Pothi name"
        inputId="new-pothi-name"
        placeholder="e.g. Morning Nitnem"
        value={newName}
        onChange={setNewName}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreate}
        submitLabel="Create"
        submitIcon="plus"
      />

      <NameInputDialog
        isOpen={pendingRenameId !== null}
        title="Rename Pothi"
        label="Pothi name"
        inputId="rename-pothi-name"
        placeholder="e.g. Morning Nitnem"
        value={renameDraft}
        onChange={setRenameDraft}
        onClose={() => setPendingRenameId(null)}
        onSubmit={confirmRename}
        submitLabel="Save"
        submitIcon="check"
      />

      <NameInputDialog
        isOpen={pendingItemRename !== null}
        title="Set a custom name"
        label="Custom name"
        inputId="rename-item-name"
        placeholder="Leave blank to use the original title"
        maxLength={200}
        value={itemNameDraft}
        onChange={setItemNameDraft}
        onClose={() => setPendingItemRename(null)}
        onSubmit={confirmItemRename}
        submitLabel="Save"
        submitIcon="check"
      />

      <ConfirmDeleteDialog
        isOpen={pendingDeleteId !== null}
        name={pendingDeleteFolder?.name}
        onClose={() => setPendingDeleteId(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};

export default MyPothi;
