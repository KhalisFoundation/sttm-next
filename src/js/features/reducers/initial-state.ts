import type { IShabad } from '@/types/shabad';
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
  LOCAL_STORAGE_KEY_FOR_SHABAD_WIDTH,
  DEFAULT_SHABAD_WIDTH,
  toShabadWidth,
} from '@/constants';
import {
  getArrayFromLocalStorage,
  getBooleanFromLocalStorage,
  getNumberFromLocalStorage,
  getStringFromLocalStorage,
} from '@/util';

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
    DEFAULT_FONT_FAMILY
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
    DEFAULT_VISRAAM_SOURCE
  ),
  visraamStyle: getStringFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_VISRAAMS_STYLE,
    DEFAULT_VISRAAM_STYLE
  ),
  centerAlignGurbani: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_CENTER_ALIGN_VIEW,
    DEFAULT_CENTER_ALIGN_GURBANI
  ),
  rightAlignGurbani: getBooleanFromLocalStorage(
    LOCAL_STORAGE_KEY_FOR_RIGHT_ALIGN_VIEW,
    DEFAULT_RIGHT_ALIGN_GURBANI
  ),
  shabadWidth: toShabadWidth(
    getStringFromLocalStorage(LOCAL_STORAGE_KEY_FOR_SHABAD_WIDTH, DEFAULT_SHABAD_WIDTH)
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
    DEFAULT_SG_BAANI_LENGTH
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
    []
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

// The legacy flat settings. A few keys have no initial value and are only set
// by an action, so they are optional here.
export type LegacyState = typeof initialState & {
  error?: { title?: string; message?: string };
  isAutoScrolling?: boolean;
  isPothiTocOpen?: boolean;
};
