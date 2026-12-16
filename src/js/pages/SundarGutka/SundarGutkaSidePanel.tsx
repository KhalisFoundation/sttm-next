import React, { useState } from 'react';
import Link from 'next/link';
import { useDispatch } from 'react-redux';
import { type PrimaryInputShape, FatehTabs, FatehTabList, FatehTab, FatehTabPanel, Icon, Box, PrimaryButton, PrimaryInput, GurmukhiKeyboard, useIsMobile, PopupMenu, useInteractionMode, cn, Skeleton } from '@khalisfoundation/sikhi-ui';
import { unicode } from 'anvaad-js';
import { ROUTES } from '@/routes';
import { sanitizeBaani } from './utils';
import { useSundarGutka } from './use-sundar-gutka';
import { useFolders } from './use-folders';
import { CreateFolderDialog } from './CreateFolderDialog';
import { AddBaaniDialog } from './AddBaaniDialog';
import { RenameFolderDialog } from './RenameFolderDialog';
import { setStagedBani } from '@/features/pothi/pothiSlice';
import { setModalOpen } from '@/features/actions';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { useMultiView } from '@/hooks';

type RowMenuItem = { key: string; label: string; danger?: boolean; onClick: () => void };

// Per-row dots menu. The wrapper swallows the click so it doesn't reach the
// row's Link / expand handler; touch users get the trigger pinned on.
const RowMenu: React.FC<{ label: string; items: RowMenuItem[]; className?: string }> = ({
  label,
  items,
  className,
}) => {
  const interactionMode = useInteractionMode();
  return (
    <div
      className={cn(
        'sundar-gutka-side-panel__menu-trigger',
        interactionMode === 'touch' && 'sundar-gutka-side-panel__menu-trigger--always-visible',
        className,
      )}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <PopupMenu placement="bottom-end" items={items}>
        <PrimaryButton
          variant="plain"
          mode="icon"
          size="sm"
          shape="circle"
          aria-label={label}
          title="Options"
        >
          <Icon name="dots-vertical-circle" className="sui-icon--sm" />
        </PrimaryButton>
      </PopupMenu>
    </div>
  );
};

const BaaniList: React.FC<{ query?: string }> = ({ query = '' }) => {
  const dispatch = useDispatch();
  const { baanies, isLoading } = useSundarGutka();
  const { addBaniToMultiView } = useMultiView();

  if (isLoading) {
    return (
      <div className="sundar-gutka-side-panel__skeleton" aria-hidden="true">
        <Skeleton variant="rounded" count={30} height={24} gap={24} />
      </div>
    );
  }

  const filtered = query
    ? baanies?.filter((b) => sanitizeBaani(b.transliteration).toLowerCase().includes(query.toLowerCase()))
    : baanies;

  const handleAddToPothi = (
    e: React.MouseEvent,
    baani: { ID: number; gurmukhiUni: string; transliteration: string },
  ) => {
    e.preventDefault();
    e.stopPropagation();
    dispatch(
      setStagedBani({
        baaniId: baani.ID,
        title: baani.gurmukhiUni || baani.transliteration,
      }),
    );
    clickEvent({ action: ACTIONS.ADD_TO_POTHI_CLICKED, label: `sundar-gutka-side-panel:bani:${baani.ID}` });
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

  return (
    <>
      <h3 className="sundar-gutka-side-panel__list-header">All Banis:</h3>
      <ul className="sundar-gutka-side-panel__list">
        {filtered?.map((baani) => (
          <li key={baani.ID} className="sundar-gutka-side-panel__row">
            <Link
              href={`${ROUTES.SUNDAR_GUTKA}/${sanitizeBaani(baani.transliteration).split(' ').join('-')}`}
              className="sundar-gutka-side-panel__item"
            >
              {baani.gurmukhiUni}
            </Link>
            <RowMenu
              label={`Options for ${baani.transliteration}`}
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
              ]}
            />
          </li>
        ))}
      </ul>
    </>
  );
};

const FolderList: React.FC = () => {
  const { folders, deleteFolder, removeBaani } = useFolders();
  const { baanies } = useSundarGutka();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [pickerFolderId, setPickerFolderId] = useState<string | null>(null);

  return (
    <div className="sundar-gutka-side-panel__folder-section">
      {folders.length === 0 ? (
        <div className="sundar-gutka-side-panel__empty">
          No folders yet
        </div>
      ) : (
        <ul className="sundar-gutka-side-panel__list">
          {folders.map((folder) => {
            const isExpanded = expandedIds.has(folder.id);
            const folderBaaniIds = new Set(
              (folder.items ?? []).filter((i) => i.type === 'bani').map((i) => i.baaniId),
            );
            const folderBaanies = baanies?.filter((b) => folderBaaniIds.has(b.ID)) ?? [];
            return (
              <li key={folder.id}>
                <div className="sundar-gutka-side-panel__row">
                  <div
                    className="sundar-gutka-side-panel__item sundar-gutka-side-panel__folder-item"
                    onClick={() => setExpandedIds((prev) => {
                      const next = new Set(prev);
                      if (isExpanded) next.delete(folder.id);
                      else next.add(folder.id);
                      return next;
                    })}
                  >
                    <Icon
                      name="arrow-right-waves-solid"
                      className={`sui-icon--sm sundar-gutka-side-panel__folder-arrow ${isExpanded ? 'sundar-gutka-side-panel__folder-arrow--expanded' : ''}`}
                    />
                    <span className="sundar-gutka-side-panel__folder-name">{folder.name}</span>
                  </div>
                  <RowMenu
                    label={`Options for ${folder.name}`}
                    className="sundar-gutka-side-panel__menu-trigger--folder"
                    items={[
                      {
                        key: 'rename',
                        label: 'Rename',
                        onClick: () => setRenameTarget({ id: folder.id, name: folder.name }),
                      },
                      {
                        key: 'delete',
                        label: 'Delete',
                        danger: true,
                        onClick: () => deleteFolder(folder.id),
                      },
                    ]}
                  />
                </div>
                {isExpanded && (
                  <ul className="sundar-gutka-side-panel__folder-banis">
                    {folderBaanies.map((baani) => (
                      <li key={baani.ID} className="sundar-gutka-side-panel__row">
                        <Link
                          href={`${ROUTES.SUNDAR_GUTKA}/${sanitizeBaani(baani.transliteration).split(' ').join('-')}`}
                          className="sundar-gutka-side-panel__item"
                        >
                          {baani.gurmukhiUni}
                        </Link>
                        <RowMenu
                          label={`Options for ${baani.transliteration}`}
                          items={[
                            {
                              key: 'delete',
                              label: 'Delete',
                              danger: true,
                              onClick: () => removeBaani(folder.id, baani.ID),
                            },
                          ]}
                        />
                      </li>
                    ))}
                    <li>
                      <div
                        className="sundar-gutka-side-panel__item sundar-gutka-side-panel__add-bani-item"
                        onClick={() => setPickerFolderId(folder.id)}
                      >
                        <Icon name="plus-waves" className="sui-icon--base" />
                        <span>Add Baani</span>
                      </div>
                    </li>
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <PrimaryButton
        className="sg-new-folder-btn"
        variant="gradient"
        shape="circle"
        size="sm"
        leftIcon={<Icon name="plus-circle-solid" className="sui-icon--base" />}
        onClick={() => setIsCreateOpen(true)}
      >
        New Folder
      </PrimaryButton>

      <CreateFolderDialog isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />

      <AddBaaniDialog folderId={pickerFolderId} onClose={() => setPickerFolderId(null)} />

      <RenameFolderDialog folder={renameTarget} onClose={() => setRenameTarget(null)} />
    </div>
  );
};

interface SundarGutkaSidePanelProps {
  /**
   * Force the tabbed (All Banis / Folders) layout on desktop too. Used on the
   * shabad-page rail, where there's no separate folders grid — so folders are
   * only reachable through the tabs. Defaults to the mobile-only behaviour.
   */
  tabbed?: boolean;
}

export const SundarGutkaSidePanel: React.FC<SundarGutkaSidePanelProps> = ({ tabbed = false }) => {
  const isMobile = useIsMobile();
  const showTabs = isMobile || tabbed;
  const [query, setQuery] = useState('');
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  // Gurmukhi display mode: once the Gurmukhi keyboard is used the query (which
  // stays romanized for filtering) is shown as Gurmukhi, and it stays that way
  // after the keyboard closes — until the field is cleared.
  const [gurmukhiMode, setGurmukhiMode] = useState(false);

  return (
    <aside className={cn('sundar-gutka-side-panel', tabbed && 'sundar-gutka-side-panel--tabbed')}>
      {/* Close button lives in BaaniPageLayout (as a sibling of
          .rail-side-panel__clip) when tabbed, so it can float past this
          panel's own right edge instead of being clipped by the
          width-animation wrapper. */}
      <Box variant="solid" className="sundar-gutka-side-panel__header">
        <span className="sundar-gutka-side-panel__sub-header">॥ ੴ ਸ੍ਰੀ ਵਾਹਿਗੁਰੂ ਜੀ ਕੀ ਫਤਹਿ ॥</span>
        <h2 className="sundar-gutka-side-panel__title">ਸੁੰਦਰ ਗੁਟਕਾ</h2>
        <PrimaryInput
          className="sundar-gutka-side-panel__search-input"
          placeholder="Search banis..."
          // sikhi-ui styles rounded-xl (.sui-input--rounded-xl) but leaves it
          // out of PrimaryInputShape; keep the shape it renders today.
          shape={'rounded-xl' as PrimaryInputShape}
          rightActions={
            <PrimaryButton variant="ghost" mode="icon" size="xs" className="sui-gurmukhi-keyboard-toggle" onClick={() => { setIsKeyboardOpen((v) => !v); setGurmukhiMode(true); }}>
              <Icon name="keyboard" className="sui-icon--sm sundar-gutka-side-panel__keyboard-icon" />
            </PrimaryButton>
          }
          // Query stays romanized (the bani filter matches transliteration and
          // the Gurmukhi keyboard emits romanized keys); render it as Gurmukhi
          // via unicode() in Gurmukhi mode so it isn't shown in English.
          value={gurmukhiMode && query ? unicode(query) : query}
          onChange={(e) => {
            if (!e.target.value) setGurmukhiMode(false);
            setQuery(e.target.value);
          }}
        >
          <GurmukhiKeyboard
            value={query}
            active={isKeyboardOpen}
            onKeyClick={(v) => {
              if (!v) setGurmukhiMode(false);
              setQuery(v);
            }}
            onClose={() => setIsKeyboardOpen(false)}
            className="sundar-gutka-side-panel__keyboard"
          />
        </PrimaryInput>
      </Box>
      <div className="sundar-gutka-side-panel__inner">
        {showTabs ? (
          <FatehTabs className="sundar-gutka-side-panel__tabs">
            <FatehTabList variant="boxed">
              <FatehTab>All Banis</FatehTab>
              <FatehTab>Folders</FatehTab>
            </FatehTabList>
            <FatehTabPanel>
              <BaaniList query={query} />
            </FatehTabPanel>
            <FatehTabPanel>
              <FolderList />
            </FatehTabPanel>
          </FatehTabs>
        ) : (
          <BaaniList query={query} />
        )}
      </div>
    </aside>
  );
};
