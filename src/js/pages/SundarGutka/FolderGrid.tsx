import React, { useState } from 'react';
import { useAppSelector } from '@/features/store/hooks';
import Link from 'next/link';
import { useDispatch } from 'react-redux';
import { PrimaryButton, Icon, ButtonCard, Badge, cn, PopupMenu, useInteractionMode } from '@khalisfoundation/sikhi-ui';
import { useFolders } from './use-folders';
import { useSundarGutka } from './use-sundar-gutka';
import { sanitizeBaani } from './utils';
import { ROUTES } from '@/routes';
import { CreateFolderDialog } from './CreateFolderDialog';
import { AddBaaniDialog } from './AddBaaniDialog';
import { RenameFolderDialog } from './RenameFolderDialog';
import { SG_BAANIS, SG_MULTIPLE_VERSION_BAANIS } from '@/constants';
import { setSgBaaniLength, setModalOpen } from '@/features/actions';
import { setStagedBani } from '@/features/pothi/pothiSlice';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { useMultiView } from '@/hooks';

interface FolderSectionProps {
  folderId: string;
  onBaniClick?: (baniId: number) => void;
}

const FolderSection: React.FC<FolderSectionProps> = ({ folderId, onBaniClick }) => {
  const dispatch = useDispatch();
  const interactionMode = useInteractionMode();
  const { folders, deleteFolder, removeBaani } = useFolders();
  const { baanies } = useSundarGutka();
  const { addBaniToMultiView } = useMultiView();
  const sgBaaniLength = useAppSelector((state) => state.sgBaaniLength);
  const lengthLabel = SG_BAANIS.find(({ length }) => length === sgBaaniLength)?.name;
  const [showPicker, setShowPicker] = useState(false);
  const [isRenameOpen, setIsRenameOpen] = useState(false);

  const folder = folders.find((f) => f.id === folderId);
  if (!folder) return null;

  const folderBaaniIds = new Set(
    (folder.items ?? []).filter((i) => i.type === 'bani').map((i) => i.baaniId),
  );
  const folderBaanies = baanies?.filter((b) => folderBaaniIds.has(b.ID)) ?? [];

  const handleAddToPothi = (
    e: React.MouseEvent,
    baani: { ID: number; gurmukhiUni: string; transliteration: string },
  ) => {
    // Stop the click from bubbling to the Link wrapper / ButtonCard so
    // we don't navigate into the bani at the same time.
    e.preventDefault();
    e.stopPropagation();
    dispatch(
      setStagedBani({
        baaniId: baani.ID,
        title: baani.gurmukhiUni || baani.transliteration,
      }),
    );
    clickEvent({ action: ACTIONS.ADD_TO_POTHI_CLICKED, label: `sundar-gutka:bani:${baani.ID}` });
    dispatch(setModalOpen('addToPothi'));
  };

  const handleAddToPothiView = (
    e: React.MouseEvent,
    baani: { ID: number; gurmukhiUni: string; transliteration: string },
  ) => {
    e.preventDefault();
    e.stopPropagation();
    addBaniToMultiView({
      baaniId: baani.ID,
      title: baani.gurmukhiUni || baani.transliteration,
      url: `${ROUTES.SUNDAR_GUTKA}/${sanitizeBaani(baani.transliteration).split(' ').join('-')}`,
    });
  };

  const handleRemoveBaani = (e: React.MouseEvent, baaniId: number) => {
    // Block the Link/ButtonCard click so we don't navigate while removing.
    e.preventDefault();
    e.stopPropagation();
    removeBaani(folder.id, baaniId);
  };

  return (
    <div className="sg-folder-section">
      <div className="sg-folder-section__header">
        <h3 className="sg-folder-section__title">{folder.name}:</h3>
        <PopupMenu
          placement="bottom-end"
          items={[
            {
              key: 'rename',
              label: 'Rename',
              onClick: () => setIsRenameOpen(true),
            },
            {
              key: 'delete',
              label: 'Delete',
              danger: true,
              onClick: () => deleteFolder(folderId),
            },
          ]}
        >
          <PrimaryButton
            variant="plain"
            mode="icon"
            size="sm"
            shape="circle"
            aria-label="Folder options"
          >
            <Icon name="dots-vertical-circle" className="sui-icon--base" />
          </PrimaryButton>
        </PopupMenu>
      </div>

      <div className="sg-folder-section__cards">
        {folderBaanies.map((baani) => {
          const hasMultipleVersions = SG_MULTIPLE_VERSION_BAANIS.some((id: number) => id === baani.ID);
          const badge = hasMultipleVersions && lengthLabel && (
            <Badge variant="secondary" size="xxs" shape="rounded" className="sg-folder-section__badge">{lengthLabel}</Badge>
          );
          // Single dots-vertical-circle popup replaces the three corner
          // buttons. The wrapper div stops the click from bubbling up to
          // the Link / ButtonCard *after* the PopupMenu's open-handler
          // (which lives on its own wrapper inside) has fired.
          const baniMenu = (
            <div
              className={cn(
                'sg-folder-section__menu-trigger',
                interactionMode === 'touch' && 'sg-folder-section__menu-trigger--always-visible',
              )}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              <PopupMenu
                placement="bottom-end"
                items={[
                  {
                    key: 'add-to-pothi',
                    label: 'Add to Pothi',
                    onClick: () =>
                      handleAddToPothi(
                        { preventDefault() { }, stopPropagation() { } } as React.MouseEvent,
                        baani,
                      ),
                  },
                  {
                    key: 'add-to-multi-view',
                    label: 'Add to Multi View',
                    onClick: () =>
                      handleAddToPothiView(
                        { preventDefault() { }, stopPropagation() { } } as React.MouseEvent,
                        baani,
                      ),
                  },
                  {
                    key: 'delete',
                    label: 'Delete',
                    danger: true,
                    onClick: () =>
                      handleRemoveBaani(
                        { preventDefault() { }, stopPropagation() { } } as React.MouseEvent,
                        baani.ID,
                      ),
                  },
                ]}
              >
                <PrimaryButton
                  variant="plain"
                  mode="icon"
                  size="xs"
                  shape="circle"
                  aria-label={`Options for ${baani.transliteration}`}
                  title="Options"
                >
                  <Icon name="dots-vertical-circle" className="sui-icon--sm" />
                </PrimaryButton>
              </PopupMenu>
            </div>
          );
          if (onBaniClick) {
            return (
              <div key={baani.ID} className="sg-folder-section__card-wrapper">
                <ButtonCard onClick={() => onBaniClick(baani.ID)}>{baani.gurmukhiUni}</ButtonCard>
                {baniMenu}
                {badge}
              </div>
            );
          }
          return (
            <Link
              key={baani.ID}
              href={`${ROUTES.SUNDAR_GUTKA}/${sanitizeBaani(baani.transliteration).split(' ').join('-')}`}
              style={{ textDecoration: 'none' }}
              className="sg-folder-section__card-wrapper"
            >
              <ButtonCard>{baani.gurmukhiUni}</ButtonCard>
              {baniMenu}
              {badge}
            </Link>
          );
        })}
        <ButtonCard className="sg-folder-section__add-card" onClick={() => setShowPicker(true)}>
          <Icon name="plus-waves" className="sui-icon--base" />
        </ButtonCard>
      </div>

      <AddBaaniDialog folderId={showPicker ? folderId : null} onClose={() => setShowPicker(false)} />

      <RenameFolderDialog folder={isRenameOpen ? folder : null} onClose={() => setIsRenameOpen(false)} />
    </div>
  );
};

interface FolderGridProps {
  className?: string;
  onBaniClick?: (baniId: number) => void;
}

export const FolderGrid: React.FC<FolderGridProps> = ({ className, onBaniClick }) => {
  const { folders } = useFolders();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const dispatch = useDispatch();
  const sgBaaniLength = useAppSelector((state) => state.sgBaaniLength);

  return (
    <div className={cn('sg-folders', className)}>
      <div className="sg-folders__header">
        <div className="sg-folders__length-selector">
          <span className="sg-folders__length-label">Bani Length</span>
          {SG_BAANIS.map(({ name, length }) => (
            <PrimaryButton
              key={length}
              variant={sgBaaniLength === length ? 'default' : 'ghost'}
              size="xs"
              onClick={() => dispatch(setSgBaaniLength(length))}
            >
              {name}
            </PrimaryButton>
          ))}
        </div>
      </div>

      {folders.map((folder) => (
        <FolderSection key={folder.id} folderId={folder.id} onBaniClick={onBaniClick} />
      ))}

      <PrimaryButton
        className="sg-new-folder-btn"
        variant="gradient"
        shape='circle'
        size="sm"
        leftIcon={<Icon name="plus-circle-solid" className="sui-icon--base" />}
        onClick={() => setIsCreateOpen(true)}
      >
        New Folder
      </PrimaryButton>

      <CreateFolderDialog isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  );
};
