import { useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import {
  addFolder as addFolderAction,
  removeFolder as removeFolderAction,
  renameFolder as renameFolderAction,
  addBaaniToFolder as addBaaniAction,
  removeBaaniFromFolder as removeBaaniAction,
} from '@/features/folders/foldersSlice';
import type { Folder, FoldersState } from '@/features/folders/foldersSlice';
import { trackEvent, ACTIONS } from '@/util/analytics';

export function useFolders() {
  const dispatch = useDispatch();
  const folders = useSelector((state: { folders: FoldersState }) => state.folders?.folders ?? []);

  // Folder analytics is wired at the hook (the single root for every call site).
  // Folder names / bani titles are user free-text — only ids are sent.
  const createFolder = useCallback((name: string) => {
    dispatch(addFolderAction(name));
    trackEvent(ACTIONS.FOLDER_CREATED, {});
  }, [dispatch]);

  const deleteFolder = useCallback((id: string) => {
    dispatch(removeFolderAction(id));
    trackEvent(ACTIONS.FOLDER_DELETED, { folder_id: id });
  }, [dispatch]);

  const renameFolder = useCallback((folderId: string, name: string) => {
    dispatch(renameFolderAction({ folderId, name }));
    trackEvent(ACTIONS.FOLDER_RENAMED, { folder_id: folderId });
  }, [dispatch]);

  const addBaani = useCallback(
    (folderId: string, baaniId: number, title: string) => {
      dispatch(addBaaniAction({ folderId, baaniId, title }));
      trackEvent(ACTIONS.FOLDER_BANI_ADDED, { folder_id: folderId, bani_id: baaniId });
    },
    [dispatch],
  );

  const removeBaani = useCallback((folderId: string, baaniId: number) => {
    dispatch(removeBaaniAction({ folderId, baaniId }));
    trackEvent(ACTIONS.FOLDER_BANI_REMOVED, { folder_id: folderId, bani_id: baaniId });
  }, [dispatch]);

  return { folders, createFolder, deleteFolder, renameFolder, addBaani, removeBaani };
}

export type { Folder };
