import { IconProps } from '@khalisfoundation/sikhi-ui';
import { TIMED_BAANI_LINKS, TEXTS, LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN } from '@/constants';
import { toAngURL, readAng, timeMath } from '@/util';
import { ACTIONS, clickEvent } from '@/util/analytics';
import { setMultiViewPanel } from '@/features/actions';
import { ROUTES } from '@/routes';
import { readLocalStorage } from '@/util/localstorage';

function navigateOrLogin(history: { push: (path: string) => void }, path: string) {
  if (readLocalStorage(LOCAL_STORAGE_KEY_FOR_SESSION_TOKEN)) {
    history.push(path);
  } else {
    window.location.href = `${process.env.SP_API}/login/sso?redirect_url=${encodeURIComponent(window.location.origin)}`;
  }
}

type ShortcutCategory = 'predefined' | 'timed-baani' | 'event' | 'custom-shabad' | 'custom-baani';

export interface CustomShabadData {
  shabadId: number;
  verseId: number;
  title: string;
}

export const customShabadId = (shabadId: number) => `custom-shabad-${shabadId}`;

export const createCustomShabadDefinition = (
  data: CustomShabadData
): ShortcutDefinition => ({
  id: customShabadId(data.shabadId),
  category: 'custom-shabad',
  icon: 'pothi',
  getTitle: () => data.title,
  getAction: (history) => history.push(`${ROUTES.SHABAD}?id=${data.shabadId}${data.verseId ? `&highlight=${data.verseId}` : ''}`),
  isAvailable: () => true,
});

export interface CustomBaaniData {
  baaniId: number;
  title: string;
  slug: string;
}

export const customBaaniId = (baaniId: number) => `custom-baani-${baaniId}`;

export const createCustomBaaniDefinition = (
  data: CustomBaaniData
): ShortcutDefinition => ({
  id: customBaaniId(data.baaniId),
  category: 'custom-baani',
  icon: 'sundar-gutka',
  getTitle: () => data.title,
  getAction: (history) => history.push(`${ROUTES.SUNDAR_GUTKA}/${data.slug}`),
  isAvailable: () => true,
});

export interface ShortcutDefinition {
  id: string;
  category: ShortcutCategory;
  icon: IconProps['name'];
  getTitle: () => string;
  /** Optional label for the edit dialog when it should differ from the tray
   *  label (e.g. the last-ang shortcut reads "Sehaj Path" here but "Ang N" on
   *  the home tray). Falls back to getTitle(). */
  getEditTitle?: () => string;
  getAction: (
    history: { push: (path: string) => void },
    deps: { dispatch: (action: unknown) => void; showMultiViewPanel?: boolean }
  ) => void;
  isAvailable: () => boolean;
}

const PREDEFINED_SHORTCUTS: ShortcutDefinition[] = [
  {
    id: 'sundar-gutka',
    category: 'predefined',
    icon: 'sundar-gutka',
    getTitle: () => 'Sundar Gutka',
    getAction: (history) => history.push(ROUTES.SUNDAR_GUTKA),
    isAvailable: () => true,
  },
  {
    id: 'hukamnama',
    category: 'predefined',
    icon: 'hukamnama',
    getTitle: () => 'Hukamnama',
    getAction: (history) => history.push(ROUTES.HUKAMNAMA),
    isAvailable: () => true,
  },
  {
    id: 'random',
    category: 'predefined',
    icon: 'random',
    getTitle: () => 'Random',
    getAction: (history) => history.push(ROUTES.RANDOM),
    isAvailable: () => true,
  },
  {
    id: 'rehat-maryada',
    category: 'predefined',
    icon: 'rehat-maryada',
    getTitle: () => 'Rehat Maryada',
    getAction: (history) => history.push(ROUTES.REHAT_MARYADA),
    isAvailable: () => true,
  },
  {
    id: 'bani-index',
    category: 'predefined',
    icon: 'bani-index',
    getTitle: () => 'Bani Index',
    getAction: (history) => history.push(ROUTES.BANI_INDEX),
    isAvailable: () => true,
  },
  {
    id: 'sangat-sync',
    category: 'predefined',
    icon: 'sangat-sync',
    getTitle: () => 'Sangat Sync',
    getAction: (history) => history.push(ROUTES.SYNC),
    isAvailable: () => true,
  },
  {
    id: 'bani-controller',
    category: 'predefined',
    icon: 'bani-controller',
    getTitle: () => 'Bani Controller',
    getAction: (history) => history.push(ROUTES.CONTROLLER),
    isAvailable: () => true,
  },
  {
    id: 'multi-view',
    category: 'predefined',
    icon: 'list',
    getTitle: () => 'Multi View',
    getAction: (_history, { dispatch, showMultiViewPanel }) => {
      dispatch(setMultiViewPanel(!showMultiViewPanel));
    },
    isAvailable: () => true,
  },
  {
    id: 'my-pothi',
    category: 'predefined',
    icon: 'pothi',
    getTitle: () => 'My Pothi',
    // MyPothi stores folders locally — no login required.
    getAction: (history) => history.push(ROUTES.MY_POTHI),
    isAvailable: () => true,
  },
  {
    id: 'my-favorites',
    category: 'predefined',
    icon: 'star',
    getTitle: () => 'My Favorites',
    getAction: (history) => navigateOrLogin(history, ROUTES.FAVOURITES),
    isAvailable: () => true,
  },
];

function getActiveNitnemBaani() {
  for (const baani of TIMED_BAANI_LINKS) {
    const timeRange = timeMath.parseTime(
      baani.startTimeInMinutes,
      baani.endTimeInMinutes
    );
    if (timeMath.isInRange(timeRange[0], timeRange[1])) {
      return baani;
    }
  }
  return null;
}

const NITNEM_REMINDER: ShortcutDefinition = {
  id: 'nitnem-reminder',
  category: 'timed-baani',
  icon: 'bell',
  getTitle: () => {
    const active = getActiveNitnemBaani();
    return active ? active.name : 'Nitnem Reminder';
  },
  getAction: (history) => {
    const active = getActiveNitnemBaani();
    if (active) {
      clickEvent({
        action: active.action,
        label: `timed baani - ${active.name}`,
      });
      history.push(active.link);
    }
  },
  isAvailable: () => getActiveNitnemBaani() !== null,
};

const EVENT_SHORTCUTS: ShortcutDefinition[] = [
  {
    id: 'last-ang-visited',
    category: 'event',
    icon: 'pothi',
    getTitle: () => {
      const ang = readAng() || 1;
      return TEXTS.SEHAJ_PAATH(String(ang));
    },
    // Home tray shows "Ang N"; the edit dialog shows "Sehaj Path".
    getEditTitle: () => 'Sehaj Path',
    getAction: (history) => {
      const ang = readAng() || 1;
      clickEvent({
        action: ACTIONS.SEHAJ_PAATH_LINK,
        label: String(ang),
      });
      history.push(
        toAngURL({ ang, source: 'G', highlight: '' })
      );
    },
    isAvailable: () => true,
  },
];

export const SHORTCUT_REGISTRY: ShortcutDefinition[] = [
  NITNEM_REMINDER,
  ...EVENT_SHORTCUTS,
  ...PREDEFINED_SHORTCUTS,
];

// Initial display order for first-time users
const DEFAULT_ORDER: string[] = [
  'last-ang-visited',
  'hukamnama',
  'random',
  'sundar-gutka',
  'rehat-maryada',
  'nitnem-reminder',
];

export const getDefaultEnabledIds = (): string[] => {
  const ids = [NITNEM_REMINDER.id, ...PREDEFINED_SHORTCUTS.map((s) => s.id)];
  const orderMap = new Map(DEFAULT_ORDER.map((id, i) => [id, i]));
  return ids.sort((a, b) => {
    const aIdx = orderMap.get(a) ?? DEFAULT_ORDER.length;
    const bIdx = orderMap.get(b) ?? DEFAULT_ORDER.length;
    return aIdx - bIdx;
  });
};
