import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  PrimaryButton,
  Icon,
  Dialog,
  FatehTabs,
  FatehTabList,
  FatehTab,
  Adorner,
  Badge,
  useInteractionMode,
  CloseButton,
} from '@khalisfoundation/sikhi-ui';
import { ShabadSearchPanel } from '@/pages/Home/ShabadSearchPanel';
import { BaaniSearchPanel } from '@/pages/Home/BaaniSearchPanel';
import type { CustomShabadData, CustomBaaniData } from '@/pages/Home/shortcut-types';
import {
  addControllerCustomShabad,
  addControllerCustomBaani,
  removeControllerCustomShabad,
  removeControllerCustomBaani,
  type ControllerShortcutsState,
} from '@/features/controller/controllerShortcutsSlice';
import { GURU_NAMES } from './guru-names';
import { clickEvent, ACTIONS } from '@/util/analytics';

interface ShortcutsListProps {
  socket: { emit: (event: string, payload: unknown) => void } | null;
  controllerPin: number;
  compact?: boolean;
  isAnnouncementMode?: boolean;
  onAnnouncementToggle?: () => void;
  /**
   * Called with the text to render on the web controller pane when the
   * operator picks any built-in announcement (Waheguru / Mool Mantra /
   * Blank) or a Guru name. The wire payload still uses AnmolLipi-encoded
   * text for the desktop overlay; this callback receives the unicode
   * form (or plain english) so Baloo Paaji can render it on web.
   */
  onShowAnnouncement?: (displayText: string) => void;
  /** Asks the parent to load a shabad on the web pane (parallel to the
   *  socket emit that drives the desktop). Used by custom shabad shortcuts. */
  onProjectShabad?: (shabadId: number, verseId?: number) => void;
  /** Asks the parent to load a bani on the web pane. Used by custom bani
   *  shortcuts. */
  onProjectBani?: (baniId: number) => void;
  /** Asks the parent to load a ceremony on the web pane. Used by the
   *  Anand Sahib (6 Pauris) shortcut. */
  onProjectCeremony?: (ceremonyId: number, verseId?: number) => void;
}

const SLIDE_TEXT: Record<string, string> = {
  'waheguru-slide': 'vwihgurU',
  'moolmantra-slide': '<> siq nwmu krqw purKu inrBau inrvYru Akwl mUriq AjUnI sYBM gur pRswid ]',
  'blank-slide': '',
};

const SLIDE_DISPLAY_TEXT: Record<string, string> = {
  'waheguru-slide': 'ਵਾਹਿਗੁਰੂ',
  'moolmantra-slide': 'ੴ ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ ਨਿਰਭਉ ਨਿਰਵੈਰੁ ਅਕਾਲ ਮੂਰਤਿ ਅਜੂਨੀ ਸੈਭੰ ਗੁਰ ਪ੍ਰਸਾਦਿ ॥',
  'blank-slide': '',
};

const SHORTCUTS = [
  { id: 'waheguru-slide', label: 'vwihgurU', gurbaniFont: true },
  { id: 'moolmantra-slide', label: 'Mool Mantra' },
  { id: 'blank-slide', label: 'Blank Slide' },
  { id: 'anand-slide', label: 'Anand Sahib (6 Pauris)' },
];

// Pixels to move per arrow click in the shortcut strip.
const SHORTCUT_SCROLL_STEP = 200;

/** Tracks whether a horizontal scroller has hidden content on either side. */
const useHorizontalOverflow = () => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const update = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    // 1px tolerance for sub-pixel scroll positions at fractional zoom levels.
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    update();
    el.addEventListener('scroll', update, { passive: true });
    // Re-check when the strip resizes or shortcuts are added/removed.
    // Guarded because jsdom (tests) has no ResizeObserver.
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(el);
    if (el.firstElementChild) observer?.observe(el.firstElementChild);
    return () => {
      el.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [update]);

  const scrollBy = (direction: -1 | 1) => {
    scrollRef.current?.scrollBy({ left: direction * SHORTCUT_SCROLL_STEP, behavior: 'smooth' });
  };

  return { scrollRef, canScrollLeft, canScrollRight, scrollBy };
};

const ShortcutsList: React.FC<ShortcutsListProps> = ({
  socket,
  controllerPin,
  compact,
  isAnnouncementMode,
  onAnnouncementToggle,
  onShowAnnouncement,
  onProjectShabad,
  onProjectBani,
  onProjectCeremony,
}) => {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [tabIndex, setTabIndex] = useState(0);
  const [isGuruOpen, setIsGuruOpen] = useState(false);
  const [guruLangTab, setGuruLangTab] = useState(0); // 0 = English, 1 = Gurmukhi
  const { scrollRef, canScrollLeft, canScrollRight, scrollBy } = useHorizontalOverflow();
  const dispatch = useDispatch();
  const customShabads = useSelector(
    (state: { controllerShortcuts?: ControllerShortcutsState }) =>
      state.controllerShortcuts?.customShabads ?? []
  );
  const customBaanis = useSelector(
    (state: { controllerShortcuts?: ControllerShortcutsState }) =>
      state.controllerShortcuts?.customBaanis ?? []
  );
  const interactionMode = useInteractionMode();
  const adornerReveal = interactionMode === 'touch' ? 'always' : 'hover';

  const handleClick = (id: string) => (e: React.MouseEvent<HTMLButtonElement>) => {
    const button = e.currentTarget;
    const prevSlide = document.querySelector('.active-slide');
    prevSlide?.classList.remove('active-slide');
    button.classList.add('active-slide');

    clickEvent({ action: ACTIONS.CONTROLLER_SHORTCUT_CLICKED, label: id });

    if (id === 'anand-slide') {
      socket?.emit('data', {
        host: 'sttm-web',
        type: 'ceremony',
        ceremonyId: 3,
        verseId: 26106,
        pin: controllerPin,
      });
      onProjectCeremony?.(3, 26106);
      return;
    }

    socket?.emit('data', {
      host: 'sttm-web',
      type: 'text',
      pin: controllerPin,
      text: SLIDE_TEXT[id],
      isGurmukhi: true,
      isAnnouncement: true,
    });
    // Mirror the announcement on the web pane. Blank slide intentionally
    // resolves to empty string so the pane shows a blank announcement
    // surface instead of the previous shabad.
    onShowAnnouncement?.(SLIDE_DISPLAY_TEXT[id] ?? '');
  };

  const announceGuru = (index: number) => {
    const guru = GURU_NAMES[index];
    if (!guru) return;
    const isGurmukhi = guruLangTab === 1;
    clickEvent({ action: ACTIONS.CONTROLLER_GURU_SELECTED, label: guru.english });
    socket?.emit('data', {
      host: 'sttm-web',
      type: 'text',
      pin: controllerPin,
      text: isGurmukhi ? guru.gurmukhi : guru.english,
      isGurmukhi,
      isAnnouncement: true,
    });
    // Mirror on web pane using the renderable form: unicode for Gurmukhi,
    // english otherwise (the AnmolLipi wire payload would garble in Baloo Paaji).
    onShowAnnouncement?.(isGurmukhi ? guru.gurmukhiUni : guru.english);
    setIsGuruOpen(false);
  };

  const guruIndexLabel = (index: number) => (index < 9 ? `0${index + 1}` : `${index + 1}`);

  const projectShabad = (data: CustomShabadData) => {
    clickEvent({
      action: ACTIONS.CONTROLLER_SHORTCUT_CLICKED,
      label: `custom-shabad:${data.shabadId}`,
    });
    socket?.emit('data', {
      host: 'sttm-web',
      type: 'shabad',
      pin: controllerPin,
      shabadId: data.shabadId,
      verseId: data.verseId,
    });
    onProjectShabad?.(data.shabadId, data.verseId);
  };

  const projectBani = (data: CustomBaaniData) => {
    clickEvent({
      action: ACTIONS.CONTROLLER_SHORTCUT_CLICKED,
      label: `custom-baani:${data.baaniId}`,
    });
    socket?.emit('data', {
      host: 'sttm-web',
      type: 'bani',
      pin: controllerPin,
      baniId: data.baaniId,
    });
    onProjectBani?.(data.baaniId);
  };

  const handleAddShabad = (data: CustomShabadData) => {
    clickEvent({
      action: ACTIONS.CONTROLLER_CUSTOM_SHABAD_ADDED,
      label: String(data.shabadId),
    });
    dispatch(addControllerCustomShabad(data));
    projectShabad(data);
    setIsAddOpen(false);
  };

  const handleAddBani = (data: CustomBaaniData) => {
    clickEvent({
      action: ACTIONS.CONTROLLER_CUSTOM_BAANI_ADDED,
      label: String(data.baaniId),
    });
    dispatch(addControllerCustomBaani(data));
    projectBani(data);
    setIsAddOpen(false);
  };

  return (
    <>
      <div className="shortcut-scroller">
        {canScrollLeft && (
          <PrimaryButton
            variant="muted"
            mode="icon"
            size="xs"
            shape="circle"
            className="shortcut-scroller__arrow shortcut-scroller__arrow--left"
            aria-label="Scroll shortcuts left"
            onClick={() => scrollBy(-1)}
          >
            <Icon name="chevron-left" className="sui-icon--sm" />
          </PrimaryButton>
        )}
        <div className="shortcut-sidebar-wrap" ref={scrollRef}>
          <div className="shortcut-sidebar">
            {SHORTCUTS.map((s) => (
              <PrimaryButton
                key={s.id}
                id={s.id}
                variant="muted"
                size="sm"
                shape={compact ? 'circle' : undefined}
                className={`shortcut-slide${s.gurbaniFont ? ' gurbani-font' : ''}`}
                onClick={handleClick(s.id)}
              >
                {s.label}
              </PrimaryButton>
            ))}
            {customShabads.map((data) => (
              <Adorner
                key={`custom-shabad-${data.shabadId}`}
                revealOn={adornerReveal}
                topRight={
                  <PrimaryButton
                    variant="plain"
                    mode="icon"
                    size="xs"
                    shape="circle"
                    aria-label={`Remove ${data.title}`}
                    onClick={() => {
                      clickEvent({
                        action: ACTIONS.CONTROLLER_CUSTOM_SHABAD_REMOVED,
                        label: String(data.shabadId),
                      });
                      dispatch(removeControllerCustomShabad(data.shabadId));
                    }}
                  >
                    <Icon
                      name="x-circle-solid"
                      className="sui-icon--base"
                      fill="var(--sui-semantic-accent-default)"
                    />
                  </PrimaryButton>
                }
              >
                <PrimaryButton
                  variant="muted"
                  size="sm"
                  shape={compact ? 'circle' : undefined}
                  className="shortcut-slide"
                  onClick={() => projectShabad(data)}
                >
                  {data.title}
                </PrimaryButton>
              </Adorner>
            ))}
            {customBaanis.map((data) => (
              <Adorner
                key={`custom-baani-${data.baaniId}`}
                revealOn={adornerReveal}
                topRight={
                  <PrimaryButton
                    variant="plain"
                    mode="icon"
                    size="xs"
                    shape="circle"
                    aria-label={`Remove ${data.title}`}
                    onClick={() => {
                      clickEvent({
                        action: ACTIONS.CONTROLLER_CUSTOM_BAANI_REMOVED,
                        label: String(data.baaniId),
                      });
                      dispatch(removeControllerCustomBaani(data.baaniId));
                    }}
                  >
                    <Icon
                      name="x-circle-solid"
                      className="sui-icon--base"
                      fill="var(--sui-semantic-accent-default)"
                    />
                  </PrimaryButton>
                }
              >
                <PrimaryButton
                  variant="muted"
                  size="sm"
                  shape={compact ? 'circle' : undefined}
                  className="shortcut-slide"
                  onClick={() => projectBani(data)}
                >
                  {data.title}
                </PrimaryButton>
              </Adorner>
            ))}
            <PrimaryButton
              id="announcement-shortcut"
              variant="muted"
              size="sm"
              shape={compact ? 'circle' : undefined}
              className={`shortcut-slide${isAnnouncementMode ? ' active-slide' : ''}`}
              onClick={() => {
                clickEvent({
                  action: ACTIONS.CONTROLLER_ANNOUNCEMENT_TOGGLED,
                  label: isAnnouncementMode ? 'off' : 'on',
                });
                onAnnouncementToggle?.();
              }}
            >
              Announcement
            </PrimaryButton>
            <PrimaryButton
              id="guru-names-shortcut"
              variant="muted"
              size="sm"
              shape={compact ? 'circle' : undefined}
              className="shortcut-slide"
              onClick={() => {
                clickEvent({ action: ACTIONS.CONTROLLER_GURU_NAMES_OPENED, label: '' });
                setIsGuruOpen(true);
              }}
            >
              Guru Names
            </PrimaryButton>
            <PrimaryButton
              id="add-new-shortcut"
              variant="amber"
              size="sm"
              shape={compact ? 'circle' : undefined}
              className="shortcut-slide"
              leftIcon={<Icon name="plus" className="sui-icon--sm" />}
              onClick={() => {
                clickEvent({ action: ACTIONS.CONTROLLER_ADD_SHORTCUT_OPENED, label: '' });
                setIsAddOpen(true);
              }}
            >
              Add new
            </PrimaryButton>
          </div>
        </div>
        {canScrollRight && (
          <PrimaryButton
            variant="muted"
            mode="icon"
            size="xs"
            shape="circle"
            className="shortcut-scroller__arrow shortcut-scroller__arrow--right"
            aria-label="Scroll shortcuts right"
            onClick={() => scrollBy(1)}
          >
            <Icon name="chevron-right" className="sui-icon--sm" />
          </PrimaryButton>
        )}
      </div>

      <Dialog
        className="shortcut-edit-dialog controller-shortcut-add-dialog"
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        variant="dashed"
        headerLeft={
          <FatehTabs
            index={tabIndex}
            onChange={setTabIndex}
            className="controller-shortcut-add-dialog__tabs"
          >
            <FatehTabList>
              <FatehTab>Shabad</FatehTab>
              <FatehTab>Bani</FatehTab>
            </FatehTabList>
          </FatehTabs>
        }
        headerRight={<CloseButton label="Close" onClick={() => setIsAddOpen(false)} />}
      >
        {tabIndex === 0 && <ShabadSearchPanel onAddShabad={handleAddShabad} />}
        {tabIndex === 1 && <BaaniSearchPanel onAddBaani={handleAddBani} />}
      </Dialog>

      <Dialog
        className="shortcut-edit-dialog controller-guru-names-dialog"
        isOpen={isGuruOpen}
        onClose={() => setIsGuruOpen(false)}
        variant="dashed"
        headerLeft={
          <FatehTabs
            index={guruLangTab}
            onChange={setGuruLangTab}
            className="controller-guru-names-dialog__tabs"
          >
            <FatehTabList>
              <FatehTab>English</FatehTab>
              <FatehTab>Gurmukhi</FatehTab>
            </FatehTabList>
          </FatehTabs>
        }
        headerRight={<CloseButton label="Close" onClick={() => setIsGuruOpen(false)} />}
      >
        <div className="bani-list">
          <ul className="bani-list__items">
            {GURU_NAMES.map((guru, index) => (
              <li
                key={guru.english}
                className="bani-list__item controller-guru-names-dialog__item"
                onClick={() => announceGuru(index)}
              >
                {/* A button for the keyboard; its click reaches the row's handler. */}
                <button type="button" className="bani-list__row-button">
                  <Badge variant="secondary" size="xs" shape="pill">
                    {guruIndexLabel(index)}
                  </Badge>
                  <span>{guruLangTab === 1 ? guru.gurmukhiUni : guru.english}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </Dialog>
    </>
  );
};

export default ShortcutsList;
