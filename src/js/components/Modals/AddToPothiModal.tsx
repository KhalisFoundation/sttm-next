import React, { FormEvent, useMemo, useState } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import { useDispatch, useSelector } from 'react-redux';
import { Dialog, Icon, PrimaryButton, SimpleSelect, CloseButton } from '@khalisfoundation/sikhi-ui';
import { buildApiUrl } from '@sttm/banidb';

import { setModalOpen } from '@/features/actions';
import {
  addPothiFolder,
  addItemToPothiFolder,
  setStagedBani,
} from '@/features/pothi/pothiSlice';
import type { PothiBani, PothiFolder } from '@/features/pothi/pothiSlice';
import { addBaaniToFolder } from '@/features/folders/foldersSlice';
import type { Folder as SgFolder, FoldersState } from '@/features/folders/foldersSlice';
import { getShabadId, showToast } from '@/util';
import { buildVersePreview, versesFromResponse } from '@/pages/MyPothi/build-verse-preview';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { newId } from '@/util/misc/new-id';

const NEW_FOLDER_VALUE = '__new__';

interface Props {
  isModalOpen: boolean;
}

const AddToPothiModal = (props: Props) => {
  const dispatch = useDispatch();
  const gurbaniVerses = useAppSelector((state) => state.gurbaniVerses);
  const pothiFolders = useAppSelector(
    (state) => (state.pothi?.folders ?? []) as PothiFolder[],
  );
  const sgFolders = useSelector(
    (state: { folders?: FoldersState }) => state.folders?.folders ?? [],
  );
  const stagedBani = useAppSelector(
    (state) => (state.pothi?.stagedBani ?? null) as PothiBani | null,
  );

  // The modal works in two modes:
  // - bani mode (when state.pothi.stagedBani is set, e.g. set by the
  //   Sundar Gutka "Add to Pothi" button)
  // - shabad mode (fallback: reads from state.gurbaniVerses, set by
  //   the verse "Add to Pothi" action)
  const isBaniMode = stagedBani !== null;

  // Bani mode: a bani item can land in either source's folders.
  // Shabad mode: SG folders are filtered out (server rejects shabad
  // items inside `source: 'sundar-gutka'` folders).
  const folders: (PothiFolder | SgFolder)[] = isBaniMode
    ? [...pothiFolders, ...sgFolders]
    : pothiFolders;

  const stagedVerse = gurbaniVerses?.[0];
  const shabadId = stagedVerse ? Number(getShabadId(stagedVerse)) : 0;
  const verseId = stagedVerse?.verseId
    ? Number(stagedVerse.verseId)
    : undefined;
  const title = isBaniMode
    ? stagedBani.title
    : (
        stagedVerse?.verse?.unicode ||
        stagedVerse?.verse?.gurmukhi ||
        `Shabad ${shabadId}`
      );

  const options = useMemo(() => {
    const existing = folders.map((f) => ({
      label:
        f.source === 'sundar-gutka' ? `${f.name} · Sundar Gutka` : f.name,
      value: f.id,
    }));
    return [
      ...existing,
      { label: existing.length ? '+ New Pothi…' : '+ Create your first Pothi…', value: NEW_FOLDER_VALUE },
    ];
  }, [folders]);

  const [selected, setSelected] = useState<string>(
    folders[0]?.id ?? NEW_FOLDER_VALUE,
  );
  const [newName, setNewName] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const handleClose = () => {
    // Always clear the staged bani so a reload (or the next shabad-mode
    // open) doesn't see stale state.
    if (isBaniMode) dispatch(setStagedBani(null));
    dispatch(setModalOpen(''));
  };

  // The modal only holds the single clicked verse, not the full shabad/bani,
  // so fetch the opening verses once at add time to build the stored preview.
  // Best-effort: a failure just means the row shows the title with no snippet.
  const fetchVersePreview = async (
    url: string,
    itemTitle: string,
  ): Promise<string> => {
    try {
      const res = await fetch(url);
      const data = await res.json();
      return buildVersePreview(versesFromResponse(data), itemTitle);
    } catch {
      return '';
    }
  };

  const shabadPreviewUrl = (id: number): string =>
    encodeURI(buildApiUrl({ id, API_URL: process.env.API_URL }));

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    let folderId = selected;

    if (selected === NEW_FOLDER_VALUE) {
      const trimmed = newName.trim();
      if (!trimmed) return;
      // Pre-generate the id so we can dispatch the add against the
      // same id in the same handler (no race with reducer-side uuid).
      folderId = newId();
      dispatch(addPothiFolder({ id: folderId, name: trimmed }));
    }

    if (!folderId) {
      handleClose();
      return;
    }
    if (!isBaniMode && !shabadId) {
      handleClose();
      return;
    }

    // Whether the item is already in the target folder, so the toast can say
    // so instead of claiming a fresh add. A just-created folder never has it.
    const targetFolder = folders.find((f) => f.id === folderId);
    const alreadyIn = !!targetFolder?.items.some((i) =>
      isBaniMode
        ? i.type === 'bani' && i.baaniId === stagedBani?.baaniId
        : i.type === 'shabad' &&
          i.shabadId === shabadId &&
          (i.verseId ?? null) === (verseId ?? null),
    );

    setSaving(true);
    try {
      if (isBaniMode) {
        // Route by the picked folder's source. Newly-created folders always
        // come from `addPothiFolder` above, so they're mypothi-sourced.
        const preview = await fetchVersePreview(
          `${process.env.BANIS_API_URL}/${stagedBani.baaniId}`,
          stagedBani.title,
        );
        if (targetFolder && targetFolder.source === 'sundar-gutka') {
          dispatch(
            addBaaniToFolder({
              folderId,
              baaniId: stagedBani.baaniId,
              title: stagedBani.title,
              ...(preview ? { preview } : {}),
            }),
          );
        } else {
          dispatch(
            addItemToPothiFolder({
              folderId,
              item: {
                type: 'bani',
                baaniId: stagedBani.baaniId,
                title: stagedBani.title,
                ...(preview ? { preview } : {}),
              },
            }),
          );
        }
        clickEvent({
          action: ACTIONS.FAVOURITE_MODAL_SAVED,
          label: `pothi:${folderId}:bani:${stagedBani.baaniId}`,
        });
      } else {
        // Only the clicked verse is in hand, so fetch the full shabad to build
        // the preview snippet.
        const preview = await fetchVersePreview(
          shabadPreviewUrl(shabadId),
          title,
        );
        dispatch(
          addItemToPothiFolder({
            folderId,
            item: {
              type: 'shabad',
              shabadId,
              verseId,
              title,
              ...(preview ? { preview } : {}),
            },
          }),
        );
        clickEvent({
          action: ACTIONS.FAVOURITE_MODAL_SAVED,
          label: `pothi:${folderId}:shabad:${shabadId}`,
        });
      }
    } finally {
      setSaving(false);
    }

    const folderName =
      selected === NEW_FOLDER_VALUE
        ? newName.trim()
        : (targetFolder?.name ?? 'your Pothi');
    const itemKind = isBaniMode ? 'Bani' : 'Shabad';
    showToast(
      alreadyIn
        ? `${itemKind} is already in ${folderName}`
        : `${itemKind} added to ${folderName}`,
    );
    handleClose();
  };

  return (
    <Dialog
      isOpen={props.isModalOpen}
      onClose={handleClose}
      variant="glass"
      className="favourite-modal"
      headerLeft={<h3>{isBaniMode ? 'Add Bani to Pothi' : 'Add to Pothi'}</h3>}
      headerRight={<CloseButton label="Close" onClick={handleClose} />}
    >
      <form onSubmit={handleSave} className="favourite-modal__form">
        <div className="favourite-modal__field">
          <label className="favourite-modal__label">Saving</label>
          <p className="favourite-modal__preview">{title}</p>
        </div>

        <div className="favourite-modal__field">
          <label className="favourite-modal__label" htmlFor="pothi-folder">
            Pick a Pothi folder
          </label>
          <SimpleSelect
            id="pothi-folder"
            className="favourite-modal__select"
            options={options}
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          />
        </div>

        {selected === NEW_FOLDER_VALUE && (
          <div className="favourite-modal__field">
            <label className="favourite-modal__label" htmlFor="pothi-new-name">
              New folder name
            </label>
            <input
              id="pothi-new-name"
              type="text"
              className="favourite-modal__textarea"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Morning Nitnem"
              autoFocus
            />
          </div>
        )}

        <div className="favourite-modal__actions">
          <PrimaryButton
            variant="outline"
            size="base"
            type="button"
            onClick={handleClose}
            disabled={saving}
          >
            Cancel
          </PrimaryButton>
          <PrimaryButton
            variant="default"
            size="base"
            type="submit"
            disabled={saving}
          >
            <Icon name="plus" size={18} />
            <span>{saving ? 'Saving…' : 'Save'}</span>
          </PrimaryButton>
        </div>
      </form>
    </Dialog>
  );
};

export default AddToPothiModal;
