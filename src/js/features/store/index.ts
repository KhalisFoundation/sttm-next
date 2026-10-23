import { compose, createStore, applyMiddleware, type AnyAction } from 'redux';
import createDebounce from 'redux-debounced';
import thunk from 'redux-thunk';
import { persistStore, persistReducer, createTransform, type PersistedState } from 'redux-persist';
import storage from 'redux-persist/lib/storage';

import type { IShabad } from '@/types/shabad';
import { FONT_OPTIONS, VISRAAM, SG_BAANIS } from '@/constants';
import reducer from '../reducers';
import shortcutsReducer, { type ShortcutsState } from '../shortcuts/shortcutsSlice';
import searchReducer, { type SearchState } from '../search/searchSlice';
import foldersReducer, { type FoldersState } from '../folders/foldersSlice';
import pothiReducer, { type PothiState } from '../pothi/pothiSlice';
import homepageBackgroundReducer, { type HomepageBackgroundState } from '../homepageBackground/homepageBackgroundSlice';
import controllerReducer, { type ControllerState } from '../controller/controllerSlice';
import controllerShortcutsReducer, { type ControllerShortcutsState } from '../controller/controllerShortcutsSlice';
import syncReducer, { type SyncState } from '../sync/syncSlice';
import {
  LOCAL_STORAGE_KEY_FOR_TRANSLATION_LANGUAGES,
  LOCAL_STORAGE_KEY_FOR_TRANSLITERATION_LANGUAGES,
  LOCAL_STORAGE_KEY_FOR_STEEK_LANGUAGES,
  LOCAL_STORAGE_KEY_FOR_LARIVAAR_ASSIST,
  LOCAL_STORAGE_KEY_FOR_LARIVAAR_ASSIST_STRENGTH,
  LOCAL_STORAGE_KEY_FOR_LARIVAAR,
  LOCAL_STORAGE_KEY_FOR_UNICODE,
  LOCAL_STORAGE_KEY_FOR_AUTO_SCROLL_MODE,
  LOCAL_STORAGE_KEY_FOR_SPLIT_VIEW,
  LOCAL_STORAGE_KEY_FOR_FONT_SIZE,
  LOCAL_STORAGE_KEY_FOR_TRANSLATION_FONT_SIZE,
  LOCAL_STORAGE_KEY_FOR_TRANSLITERATION_FONT_SIZE,
  LOCAL_STORAGE_KEY_FOR_LINE_HEIGHT,
  LOCAL_STORAGE_KEY_FOR_FONT_FAMILY,
  LOCAL_STORAGE_KEY_FOR_DARK_MODE,
  LOCAL_STORAGE_KEY_FOR_PARAGRAPH_MODE,
  LOCAL_STORAGE_KEY_FOR_READING_MODE,
  LOCAL_STORAGE_KEY_FOR_SEHAJ_PAATH_MODE,
  LOCAL_STORAGE_KEY_FOR_VISRAAMS,
  LOCAL_STORAGE_KEY_FOR_IMMERSIVE_READING,
  LOCAL_STORAGE_KEY_FOR_CENTER_ALIGN_VIEW,
  LOCAL_STORAGE_KEY_FOR_RIGHT_ALIGN_VIEW,
  LOCAL_STORAGE_KEY_FOR_VISRAAM_SOURCE,
  LOCAL_STORAGE_KEY_FOR_VISRAAMS_STYLE,
  LOCAL_STORAGE_KEY_FOR_SG_BAANI_LENGTH,
  LOCAL_STORAGE_KEY_FOR_PRESENT_VERSES_PER_PAGE,
  LOCAL_STORAGE_KEY_FOR_MULTIPLE_SHABADS,
  LOCAL_STORAGE_KEY_FOR_CARTOONIFIED_PAGES,
  LOCAL_STORAGE_KEY_FOR_SHABAD_AUDIO_PLAYER,
  DEFAULT_TRANSLATION_LANGUAGES,
  DEFAULT_TRANSLITERATION_LANGUAGES,
  DEFAULT_STEEK_LANGUAGES,
  DEFAULT_LARIVAAR_ASSIST,
  DEFAULT_LARIVAAR_ASSIST_STRENGTH,
  DEFAULT_LARIVAAR,
  DEFAULT_UNICODE,
  DEFAULT_SPLIT_VIEW,
  DEFAULT_FONT_SIZE,
  DEFAULT_TRANSLATION_FONT_SIZE,
  DEFAULT_TRANSLITERATION_FONT_SIZE,
  DEFAULT_LINE_HEIGHT,
  DEFAULT_FONT_FAMILY,
  DEFAULT_DARK_MODE,
  DEFAULT_AUTO_SCROLL_MODE,
  DEFAULT_PARAGRAPH_MODE,
  DEFAULT_READING_MODE,
  DEFAULT_SEHAJ_PAATH_MODE,
  DEFAULT_VISRAAMS,
  DEFAULT_IMMERSIVE_READING,
  DEFAULT_CENTER_ALIGN_GURBANI,
  DEFAULT_RIGHT_ALIGN_GURBANI,
  DEFAULT_VISRAAM_SOURCE,
  DEFAULT_VISRAAM_STYLE,
  DEFAULT_SG_BAANI_LENGTH,
  DEFAULT_PRESENT_VERSES_PER_PAGE,
  DEFAULT_MAHAAN_KOSH_TOOLTIP,
  LOCAL_STORAGE_KEY_FOR_ENGLISH_TRANSLATION_LANGUAGES,
  DEFAULT_ENGLISH_TRANSLATION_LANGUAGES,
  LOCAL_STORAGE_KEY_FOR_HINDI_TRANSLATION_LANGUAGES,
  DEFAULT_HINDI_TRANSLATION_LANGUAGES,
  DEFAULT_CARTOONIFIED_PAGES,
  DEFAULT_SHABAD_AUDIO_PLAYER,
  LOCAL_STORAGE_KEY_FOR_MAHAAN_KOSH_TOOLTIP,
} from '../../constants';
import {
  getArrayFromLocalStorage,
  getBooleanFromLocalStorage,
  getNumberFromLocalStorage,
  getStringFromLocalStorage,
} from '../../util';

// Check if we're in a browser environment
const isBrowser = typeof window !== 'undefined';

// Font sizes used to be stored as em multipliers (0.75–3.2). They are
// now stored as px (12–48+). Any persisted value below 10 is treated
// as the old em value and upgraded in-place so existing users don't
// jump back to defaults.
const EM_TO_PX_THRESHOLD = 10;
const migrateFontSizeFromEm = (value: number, key: string): number => {
  if (value >= EM_TO_PX_THRESHOLD) return value;
  const px = Math.round(value * 16);
  if (isBrowser) {
    try { window.localStorage.setItem(key, String(px)); } catch { /* ignore quota */ }
  }
  return px;
};

export const initialState = {
  // Start optimistic. navigator.onLine is unreliable (Chrome can report false
  // while connected), so Layout confirms with a real request on mount and only
  // flips to offline if that fails — no false offline screen at load.
  online: true,
  showAdvancedOptions: false,
  showTransliterationOptions: false,
  showTranslationOptions: false,
  fullScreenMode: false,
  translationLanguages: getArrayFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_TRANSLATION_LANGUAGES,
    DEFAULT_TRANSLATION_LANGUAGES
  ),
  transliterationLanguages: getArrayFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_TRANSLITERATION_LANGUAGES,
    DEFAULT_TRANSLITERATION_LANGUAGES
  ),
  larivaarAssist: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_LARIVAAR_ASSIST,
    DEFAULT_LARIVAAR_ASSIST
  ),
  larivaarAssistStrength: getNumberFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_LARIVAAR_ASSIST_STRENGTH,
    DEFAULT_LARIVAAR_ASSIST_STRENGTH
  ),
  larivaar: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_LARIVAAR,
    DEFAULT_LARIVAAR
  ),
  unicode: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_UNICODE,
    DEFAULT_UNICODE
  ),
  splitView: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_SPLIT_VIEW,
    DEFAULT_SPLIT_VIEW
  ),
  // Font sizes are stored in px now. Older builds wrote em values (~0.875–3.2)
  // to localStorage — migrate by multiplying anything below 10 by 16.
  fontSize: migrateFontSizeFromEm(
    getNumberFromLocalStorage(LOCAL_STORAGE_KEY_FOR_FONT_SIZE, DEFAULT_FONT_SIZE),
    LOCAL_STORAGE_KEY_FOR_FONT_SIZE,
  ),
  translationFontSize: migrateFontSizeFromEm(
    getNumberFromLocalStorage(LOCAL_STORAGE_KEY_FOR_TRANSLATION_FONT_SIZE, DEFAULT_TRANSLATION_FONT_SIZE),
    LOCAL_STORAGE_KEY_FOR_TRANSLATION_FONT_SIZE,
  ),
  transliterationFontSize: migrateFontSizeFromEm(
    getNumberFromLocalStorage(LOCAL_STORAGE_KEY_FOR_TRANSLITERATION_FONT_SIZE, DEFAULT_TRANSLITERATION_FONT_SIZE),
    LOCAL_STORAGE_KEY_FOR_TRANSLITERATION_FONT_SIZE,
  ),
  lineHeight: getNumberFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_LINE_HEIGHT,
    DEFAULT_LINE_HEIGHT
  ),
  fontFamily: getStringFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_FONT_FAMILY,
    DEFAULT_FONT_FAMILY,
    Object.keys(FONT_OPTIONS)
  ),
  paragraphMode: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_PARAGRAPH_MODE,
    DEFAULT_PARAGRAPH_MODE
  ),
  readingMode: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_READING_MODE,
    DEFAULT_READING_MODE
  ),
  darkMode: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_DARK_MODE,
    DEFAULT_DARK_MODE
  ),
  // Bumped by the dark-mode keyboard shortcut; ThemeBridge turns it into a
  // theme switch (see ThemeBridge).
  themeToggleNonce: 0,
  mahaanKoshTooltip: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_MAHAAN_KOSH_TOOLTIP,
    DEFAULT_MAHAAN_KOSH_TOOLTIP
  ),
  autoScrollMode: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_AUTO_SCROLL_MODE,
    DEFAULT_AUTO_SCROLL_MODE
  ),
  visraams: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_VISRAAMS,
    DEFAULT_VISRAAMS
  ),
  immersiveReading: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_IMMERSIVE_READING,
    DEFAULT_IMMERSIVE_READING
  ),
  visraamSource: getStringFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_VISRAAM_SOURCE,
    DEFAULT_VISRAAM_SOURCE,
    Object.keys(VISRAAM.SOURCES)
  ),
  visraamStyle: getStringFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_VISRAAMS_STYLE,
    DEFAULT_VISRAAM_STYLE,
    Object.keys(VISRAAM.TYPES)
  ),
  centerAlignGurbani: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_CENTER_ALIGN_VIEW,
    DEFAULT_CENTER_ALIGN_GURBANI
  ),
  rightAlignGurbani: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_RIGHT_ALIGN_VIEW,
    DEFAULT_RIGHT_ALIGN_GURBANI
  ),
  sehajPaathMode: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_SEHAJ_PAATH_MODE,
    DEFAULT_SEHAJ_PAATH_MODE
  ),
  hindiTranslationLanguages: getArrayFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_HINDI_TRANSLATION_LANGUAGES,
    DEFAULT_HINDI_TRANSLATION_LANGUAGES
  ),
  englishTranslationLanguages: getArrayFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_ENGLISH_TRANSLATION_LANGUAGES,
    DEFAULT_ENGLISH_TRANSLATION_LANGUAGES
  ),
  steekLanguages: getArrayFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_STEEK_LANGUAGES,
    DEFAULT_STEEK_LANGUAGES
  ),
  sgBaaniLength: getStringFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_SG_BAANI_LENGTH,
    DEFAULT_SG_BAANI_LENGTH,
    SG_BAANIS.map((baani) => baani.length)
  ),
  presentVersesPerPage: getNumberFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_PRESENT_VERSES_PER_PAGE,
    DEFAULT_PRESENT_VERSES_PER_PAGE
  ),
  isLoadingAng: false,
  isMahankoshTooltipActive: false,
  isMahankoshTooltipExplaination: false,
  prefetchAng: undefined,
  showSettingsPanel: false,
  showKeyboardShortcutsPanel: false,
  multipleShabads: getArrayFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_MULTIPLE_SHABADS,
    [],
    // Saved verses are objects; anything else would crash the multi-view bar.
    (item) => !!item && typeof item === 'object',
  ),
  showMultiViewPanel: false,
  isSidebarOpen: false,
  isSearchPanelOpen: false,
  isModalOpen: false,
  modalOpened: '',
  gurbaniVerses: [] as IShabad[],
  showCartoonifiedPages: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_CARTOONIFIED_PAGES,
    DEFAULT_CARTOONIFIED_PAGES
  ),
  showShabadAudioPlayer: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_SHABAD_AUDIO_PLAYER,
    DEFAULT_SHABAD_AUDIO_PLAYER
  ),
};

// Compose legacy flat reducer with the new shortcuts slice.
// Legacy state keys (darkMode, showMultiViewPanel, etc.) stay at the root,
// while the shortcuts slice lives under state.shortcuts.
function rootReducer(state, action: AnyAction) {
  const legacyState = reducer(state, action);
  return {
    ...legacyState,
    shortcuts: shortcutsReducer(state?.shortcuts, action),
    search: searchReducer(state?.search, action),
    folders: foldersReducer(state?.folders, action),
    pothi: pothiReducer(state?.pothi, action),
    homepageBackground: homepageBackgroundReducer(state?.homepageBackground, action),
    controller: controllerReducer(state?.controller, action),
    controllerShortcuts: controllerShortcutsReducer(state?.controllerShortcuts, action),
    sync: syncReducer(state?.sync, action),
  };
}

export const searchTabIsNotPersisted = createTransform<SearchState, Omit<SearchState, 'searchTabIndex'>>(
  (state) => {
    const stored: Partial<SearchState> = { ...state };
    delete stored.searchTabIndex;
    return stored as Omit<SearchState, 'searchTabIndex'>;
  },
  (persisted) => ({ ...persisted, searchTabIndex: 0 }),
  { whitelist: ['search'] },
);

// Each persisted slice is laid over the slice's current initial state, so a
// field added after the reader last visited is filled in instead of missing
// (redux-persist's default merge replaces the whole slice). Runs on every
// rehydrate whose stored version is older than PERSIST_VERSION.
const PERSIST_VERSION = 1;
const PERSISTED_SLICES = ['shortcuts', 'search', 'folders', 'pothi', 'homepageBackground', 'controllerShortcuts'] as const;
const INIT_ACTION = { type: '@@sttm/INIT' } as AnyAction;
export const fillPersistedSlices = (persisted: Record<string, unknown> | undefined) => {
  if (!persisted || typeof persisted !== 'object') return persisted;
  const fresh = rootReducer(undefined, INIT_ACTION) as Record<string, unknown>;
  const filled: Record<string, unknown> = { ...persisted };
  for (const slice of PERSISTED_SLICES) {
    const stored = persisted[slice];
    const initial = fresh[slice];
    if (stored && typeof stored === 'object' && !Array.isArray(stored) && initial && typeof initial === 'object') {
      filled[slice] = { ...(initial as object), ...(stored as object) };
    } else if (stored !== undefined && !(stored && typeof stored === 'object')) {
      // Junk where an object should be: start that slice afresh.
      filled[slice] = initial;
    }
  }
  return filled;
};

const persistConfig = {
  key: 'sttm',
  storage,
  version: PERSIST_VERSION,
  migrate: (state: PersistedState) =>
    Promise.resolve(fillPersistedSlices(state as Record<string, unknown> | undefined) as PersistedState),
  whitelist: [...PERSISTED_SLICES],
  transforms: [searchTabIsNotPersisted],
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

const composeEnhancers = (isBrowser && (window as unknown as { __REDUX_DEVTOOLS_EXTENSION_COMPOSE__?: typeof compose }).__REDUX_DEVTOOLS_EXTENSION_COMPOSE__) || compose;
const enhancer = composeEnhancers(applyMiddleware(createDebounce(), thunk));
const store = createStore(persistedReducer, initialState, enhancer);

export const persistor = persistStore(store);

// The legacy flat state (typeof initialState) plus the eight combined slices
// grafted on by rootReducer. Without the intersection, typed selectors reading
// state.search.*, state.folders.*, etc. would not compile.
export type RootState = typeof initialState & {
  shortcuts: ShortcutsState;
  search: SearchState;
  folders: FoldersState;
  pothi: PothiState;
  homepageBackground: HomepageBackgroundState;
  controller: ControllerState;
  controllerShortcuts: ControllerShortcutsState;
  sync: SyncState;
};
export type AppDispatch = typeof store.dispatch;

export default store;
