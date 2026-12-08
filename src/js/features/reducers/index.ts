import {
  TOGGLE_ADVANCED_OPTIONS,
  TOGGLE_TRANSLATION_OPTIONS,
  TOGGLE_TRANSLITERATION_OPTIONS,
  TOGGLE_LARIVAAR_ASSIST_OPTION,
  TOGGLE_LARIVAAR_OPTION,
  TOGGLE_DARK_MODE,
  TOGGLE_MAHAAN_KOSH_TOOLTIP,
  TOGGLE_AUTO_SCROLL_MODE,
  TOGGLE_PARAGRAPH_MODE,
  TOGGLE_READING_MODE,
  TOGGLE_SPLIT_VIEW_OPTION,
  TOGGLE_VISRAAMS,
  TOGGLE_IMMERSIVE_READING,
  TOGGLE_SEHAJ_PAATH_MODE,
  TOGGLE_SETTINGS_PANEL,
  TOGGLE_KEYBOARD_SHORTCUTS_PANEL,
  SET_SETTINGS_PANEL,
  SET_KEYBOARD_SHORTCUTS_PANEL,
  SET_MAHANKOSH_TOOLTIP_EXPLAINATION,
  SET_MAHANKOSH_TOOLTIP_ACTIVE,
  SET_VISRAAM_SOURCE,
  SET_VISRAAM_STYLE,
  SET_CENTER_ALIGN_OPTION,
  SET_RIGHT_ALIGN_OPTION,
  SET_SHABAD_WIDTH,
  SET_UNICODE,
  SET_FONT_SIZE,
  SET_TRANSLATION_FONT_SIZE,
  SET_TRANSLITERATION_FONT_SIZE,
  SET_LINE_HEIGHT,
  SET_AUTOSCROLLING,
  SET_TRANSLATION_LANGUAGES,
  SET_TRANSLITERATION_LANGUAGES,
  SET_STEEK_LANGUAGES,
  SET_LARIVAAR_ASSIST_STRENGTH,
  SET_ONLINE_MODE,
  SET_DARK_MODE,
  SET_AUTO_SCROLL_MODE,
  SET_PARAGRAPH_MODE,
  SET_READING_MODE,
  SET_SEHAJ_PAATH_MODE,
  SET_VISRAAMS,
  SET_SPLIT_VIEW,
  SET_FULLSCREEN_MODE,
  SET_LOADING_ANG,
  SET_PREFETCH_ANG,
  SET_SG_BAANI_LENGTH,
  SET_PRESENT_VERSES_PER_PAGE,
  SET_ERROR,
  CHANGE_FONT,
  SET_MULTIPLE_SHABADS,
  CLEAR_MULTIPLE_SHABADS,
  REMOVE_MULTIPLE_SHABADS,
  SET_MULTI_VIEW_PANEL,
  SET_SIDEBAR_OPEN,
  SET_POTHI_TOC_OPEN,
  SET_SEARCH_PANEL_OPEN,
  SET_ENGLISH_TRANSLATION_LANGUAGES,
  SET_HINDI_TRANSLATION_LANGUAGES,
  TOGGLE_CARTOONIFIED_PAGES,
  SET_CARTOONIFIED_PAGES,
  SET_MODAL_OPENED,
  SET_GURBANI_VERSES,
  TOGGLE_SHABAD_AUDIO_PLAYER,
  SET_SHABAD_AUDIO_PLAYER,
} from '../actions';
import {
  toShabadWidth,
  PUNJABI_LANGUAGE,
  HINDI_LANGUAGE,
  ENGLISH_LANGUAGE,
} from '@/constants';
import type { UnknownAction } from '@reduxjs/toolkit';

import { initialState, type LegacyState } from './initial-state';

/**
 * The legacy flat settings reducer. It only computes the next state: the
 * localStorage writes and analytics events for these actions run from
 * `createLegacySideEffectsMiddleware` (./side-effects.ts) in the store.
 */
export default function reducer(
  state: LegacyState = initialState,
  // Legacy actions carry an untyped payload.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action: UnknownAction & { payload?: any },
): LegacyState {
  switch (action.type) {
    case SET_MAHANKOSH_TOOLTIP_EXPLAINATION: {
      return {
        ...state,
        isMahankoshTooltipExplaination: action.payload,
      };
    }
    case SET_MAHANKOSH_TOOLTIP_ACTIVE: {
      return {
        ...state,
        isMahankoshTooltipActive: action.payload,
      };
    }
    case SET_LOADING_ANG: {
      return {
        ...state,
        isLoadingAng: action.payload,
      };
    }
    case SET_PREFETCH_ANG: {
      return {
        ...state,
        prefetchAng: action.payload,
      };
    }
    case SET_ONLINE_MODE: {
      {
        return {
          ...state,
          online: action.payload,
        };
      }
    }
    case SET_FULLSCREEN_MODE: {
      return {
        ...state,
        fullScreenMode: action.payload,
      };
    }

    case TOGGLE_TRANSLITERATION_OPTIONS: {
      const showTransliterationOptions = !state.showTransliterationOptions;
      return {
        ...state,
        showTransliterationOptions,
      };
    }
    case TOGGLE_TRANSLATION_OPTIONS: {
      const showTranslationOptions = !state.showTranslationOptions;
      return {
        ...state,
        showTranslationOptions,
      };
    }
    case TOGGLE_ADVANCED_OPTIONS: {
      const showAdvancedOptions = !state.showAdvancedOptions;
      return {
        ...state,
        showAdvancedOptions,
      };
    }
    case TOGGLE_SETTINGS_PANEL: {
      const showSettingsPanel = !state.showSettingsPanel;
      return {
        ...state,
        showSettingsPanel,
      };
    }
    case SET_SETTINGS_PANEL: {
      return {
        ...state,
        showSettingsPanel: action.payload,
      };
    }
    case SET_KEYBOARD_SHORTCUTS_PANEL: {
      return {
        ...state,
        showKeyboardShortcutsPanel: action.payload,
      };
    }
    case TOGGLE_KEYBOARD_SHORTCUTS_PANEL: {
      const showKeyboardShortcutsPanel = !state.showKeyboardShortcutsPanel;
      return {
        ...state,
        showKeyboardShortcutsPanel,
      };
    }
    // Dark mode is owned by the library theme now. The keyboard shortcut still
    // dispatches this; it just bumps a nonce that ThemeBridge turns into a
    // setTheme() call (which then mirrors back into `darkMode` via SET_DARK_MODE).
    case TOGGLE_DARK_MODE: {
      return {
        ...state,
        themeToggleNonce: (state.themeToggleNonce || 0) + 1,
      };
    }

    case TOGGLE_MAHAAN_KOSH_TOOLTIP: {
      const mahaanKoshTooltip = !state.mahaanKoshTooltip;

      return {
        ...state,
        mahaanKoshTooltip,
      };
    }

    case TOGGLE_CARTOONIFIED_PAGES: {
      const showCartoonifiedPages = !state.showCartoonifiedPages;

      return {
        ...state,
        showCartoonifiedPages,
      };
    }

    case TOGGLE_SHABAD_AUDIO_PLAYER: {
      const showShabadAudioPlayer = !state.showShabadAudioPlayer;

      return {
        ...state,
        showShabadAudioPlayer,
      };
    }

    case TOGGLE_AUTO_SCROLL_MODE: {
      const autoScrollMode = !state.autoScrollMode;


      return {
        ...state,
        autoScrollMode,
      };
    }

    case SET_SEHAJ_PAATH_MODE: {
      const sehajPaathMode = action.payload;


      return {
        ...state,
        sehajPaathMode,
      };
    }

    case TOGGLE_SEHAJ_PAATH_MODE: {
      const sehajPaathMode = !state.sehajPaathMode;


      return {
        ...state,
        sehajPaathMode,
      };
    }

    case TOGGLE_PARAGRAPH_MODE: {
      const paragraphMode = !state.paragraphMode;


      return {
        ...state,
        paragraphMode,
      };
    }

    case TOGGLE_READING_MODE: {
      const readingMode = !state.readingMode;


      return {
        ...state,
        readingMode,
      };
    }

    case TOGGLE_VISRAAMS: {
      const visraams = !state.visraams;


      return {
        ...state,
        visraams,
      };
    }
    case TOGGLE_IMMERSIVE_READING: {
      const immersiveReading = !state.immersiveReading;


      return {
        ...state,
        immersiveReading,
      };
    }
    case SET_VISRAAM_SOURCE: {
      const visraamSource = action.payload;
      return {
        ...state,
        visraamSource,
      };
    }

    case SET_VISRAAM_STYLE: {
      const visraamStyle = action.payload;
      return {
        ...state,
        visraamStyle,
      };
    }
    case TOGGLE_SPLIT_VIEW_OPTION: {
      const splitView = !state.splitView;

      return {
        ...state,
        splitView,
      };
    }
    case TOGGLE_LARIVAAR_OPTION: {
      const larivaarAssist = state.larivaarAssist && false;
      const larivaar = !state.larivaar;
      return {
        ...state,
        larivaar,
        larivaarAssist,
      };
    }
    case TOGGLE_LARIVAAR_ASSIST_OPTION: {
      let larivaar = state.larivaar;

      if (!larivaar) larivaar = !larivaar;

      const larivaarAssist = !state.larivaarAssist;


      return {
        ...state,
        larivaarAssist,
        larivaar,
      };
    }

    case SET_AUTOSCROLLING: {
      return {
        ...state,
        isAutoScrolling: action.payload,
      };
    }

    case SET_UNICODE: {
      const unicode = action.payload || false;
      return {
        ...state,
        unicode,
      };
    }
    case SET_FONT_SIZE: {
      const fontSize = parseFloat(action.payload);

      if (fontSize === state.fontSize) return state;

      return {
        ...state,
        fontSize,
      };
    }
    case SET_TRANSLATION_FONT_SIZE: {
      const translationFontSize = parseFloat(action.payload);

      if (translationFontSize === state.translationFontSize) return state;

      return {
        ...state,
        translationFontSize,
      };
    }
    case SET_TRANSLITERATION_FONT_SIZE: {
      const transliterationFontSize = parseFloat(action.payload);

      if (transliterationFontSize === state.transliterationFontSize)
        return state;

      return {
        ...state,
        transliterationFontSize,
      };
    }
    case SET_LINE_HEIGHT: {
      const lineHeight = parseFloat(action.payload);

      if (lineHeight === state.lineHeight) return state;

      return {
        ...state,
        lineHeight,
      };
    }

    // Presenter view: 0 keeps the whole shabad on screen; any other N pages
    // through it N verses at a time.
    case SET_PRESENT_VERSES_PER_PAGE: {
      const presentVersesPerPage = action.payload;



      return {
        ...state,
        presentVersesPerPage,
      };
    }

    case SET_SG_BAANI_LENGTH: {
      const sgBaaniLength = action.payload;



      return {
        ...state,
        sgBaaniLength,
      };
    }

    case CHANGE_FONT: {
      const fontFamily = action.payload;
      const unicode = fontFamily === 'unicode_font' || fontFamily === 'Baloo Paaji 2';
      return {
        ...state,
        unicode,
        fontFamily,
      };
    }
    case SET_TRANSLATION_LANGUAGES: {
      const isPunjabiLanguageSelected = action.payload.includes('punjabi');
      const isEnglishLanguageSelected = action.payload.includes('english');
      const isHindiLanguageSelected = action.payload.includes('hindi');

      const translationLanguages = action.payload || [];

      const isSteekLanguageSelected = state.steekLanguages.length > 0;
      let steekLanguages = [];
      if (isPunjabiLanguageSelected) {
        if (isSteekLanguageSelected) steekLanguages = state.steekLanguages;
        else {
          steekLanguages = ['BaniDB'];
        }
      }

      const isEnglishTranslationLanguageSelected =
        state.englishTranslationLanguages.length > 0;
      let englishTranslationLanguages = [];
      if (isEnglishLanguageSelected) {
        if (isEnglishTranslationLanguageSelected)
          englishTranslationLanguages = state.englishTranslationLanguages;
        else {
          englishTranslationLanguages = ['BaniDB'];
        }
      }

      const isHindiTranslationLanguageSelected =
        state.hindiTranslationLanguages.length > 0;
      let hindiTranslationLanguages = [];
      if (isHindiLanguageSelected) {
        if (isHindiTranslationLanguageSelected)
          hindiTranslationLanguages = state.hindiTranslationLanguages;
        else {
          hindiTranslationLanguages = ['sahib singh'];
        }
      }



      // save steeks as well to local storage



      return {
        ...state,
        translationLanguages,
        steekLanguages,
        englishTranslationLanguages,
        hindiTranslationLanguages,
      };
    }

    case SET_STEEK_LANGUAGES: {
      const steekLanguages = action.payload || [];

      let translationLanguages = state.translationLanguages;
      if (steekLanguages.length > 0) {
        const isPunjabiLanguageSelected =
          state.translationLanguages.includes(PUNJABI_LANGUAGE);
        translationLanguages = isPunjabiLanguageSelected
          ? state.translationLanguages
          : [...state.translationLanguages, PUNJABI_LANGUAGE];
      } else {
        translationLanguages = state.translationLanguages.filter(
          (t: string) => t !== PUNJABI_LANGUAGE
        );
      }




      return {
        ...state,
        translationLanguages,
        steekLanguages,
      };
    }

    case SET_ENGLISH_TRANSLATION_LANGUAGES: {
      const englishTranslationLanguages = action.payload || [];

      let translationLanguages = [];
      if (englishTranslationLanguages.length > 0) {
        const isEnglishLanguageSelected =
          state.translationLanguages.includes(ENGLISH_LANGUAGE);
        translationLanguages = isEnglishLanguageSelected
          ? state.translationLanguages
          : [...state.translationLanguages, ENGLISH_LANGUAGE];
      } else {
        translationLanguages = state.translationLanguages.filter(
          (t: string) => t !== ENGLISH_LANGUAGE
        );
      }




      return {
        ...state,
        translationLanguages,
        englishTranslationLanguages,
      };
    }

    case SET_HINDI_TRANSLATION_LANGUAGES: {
      const hindiTranslationLanguages = action.payload || [];

      let translationLanguages = [];
      if (hindiTranslationLanguages.length > 0) {
        const isHindiLanguageSelected =
          state.translationLanguages.includes(HINDI_LANGUAGE);
        translationLanguages = isHindiLanguageSelected
          ? state.translationLanguages
          : [...state.translationLanguages, HINDI_LANGUAGE];
      } else {
        translationLanguages = state.translationLanguages.filter(
          (t: string) => t !== HINDI_LANGUAGE
        );
      }




      return {
        ...state,
        translationLanguages,
        hindiTranslationLanguages,
      };
    }

    case SET_LARIVAAR_ASSIST_STRENGTH: {
      const larivaarAssistStrength = action.payload;


      return {
        ...state,
        larivaarAssistStrength,
      };
    }

    case SET_TRANSLITERATION_LANGUAGES: {
      const transliterationLanguages = action.payload || [];
      return {
        ...state,
        transliterationLanguages,
      };
    }
    case SET_PARAGRAPH_MODE: {
      const paragraphMode = action.payload;

      return {
        ...state,
        paragraphMode,
      };
    }
    case SET_DARK_MODE: {
      const darkMode = action.payload || false;
      return {
        ...state,
        darkMode,
      };
    }

    case SET_CARTOONIFIED_PAGES: {
      const showCartoonifiedPages = action.payload || false;
      return {
        ...state,
        showCartoonifiedPages,
      };
    }

    case SET_SHABAD_AUDIO_PLAYER: {
      const showShabadAudioPlayer = action.payload || false;
      return {
        ...state,
        showShabadAudioPlayer,
      };
    }

    case SET_AUTO_SCROLL_MODE: {
      const autoScrollMode = action.payload || false;
      return {
        ...state,
        autoScrollMode,
      };
    }
    case SET_VISRAAMS: {
      const visraams = action.payload || false;
      return {
        ...state,
        visraams,
      };
    }
    case SET_SPLIT_VIEW: {
      const splitView = action.payload || false;
      return {
        ...state,
        splitView,
      };
    }
    case SET_CENTER_ALIGN_OPTION: {
      const centerAlignGurbani = action.payload;

      // Center and right alignment are mutually exclusive.
      const rightAlignGurbani = centerAlignGurbani ? false : state.rightAlignGurbani;
      return {
        ...state,
        centerAlignGurbani,
        rightAlignGurbani,
      };
    }
    case SET_RIGHT_ALIGN_OPTION: {
      const rightAlignGurbani = action.payload;

      // Center and right alignment are mutually exclusive.
      const centerAlignGurbani = rightAlignGurbani ? false : state.centerAlignGurbani;
      return {
        ...state,
        rightAlignGurbani,
        centerAlignGurbani,
      };
    }
    case SET_SHABAD_WIDTH: {
      const shabadWidth = toShabadWidth(action.payload);
      return {
        ...state,
        shabadWidth,
      };
    }

    case SET_MULTIPLE_SHABADS: {
      const newShabad = action.payload;
      // Legacy entries had no `type` and were shabads only; treat
      // missing `type` as 'shabad' so shabad/bani id spaces don't collide.
      const newType = newShabad.type ?? 'shabad';
      const multipleShabads =
        state.multipleShabads.findIndex(
          (e: { type?: string; id?: number }) => (e.type ?? 'shabad') === newType && e.id === newShabad.id,
        ) === -1
          ? [...state.multipleShabads, newShabad]
          : [...state.multipleShabads];


      return {
        ...state,
        multipleShabads,
      };
    }

    case REMOVE_MULTIPLE_SHABADS: {
      // Payload is either a raw id (legacy shabad-only callers) or
      // `{ type, id }` so banis can be removed without colliding with
      // a shabad sharing the same id space.
      const payload = action.payload;
      const targetType =
        typeof payload === 'object' ? payload.type ?? 'shabad' : 'shabad';
      const targetId = typeof payload === 'object' ? payload.id : payload;
      const multipleShabads = state.multipleShabads.filter(
        (item: { type?: string; id?: number }) => !((item.type ?? 'shabad') === targetType && item.id === targetId),
      );


      return {
        ...state,
        multipleShabads,
      };
    }

    case CLEAR_MULTIPLE_SHABADS: {
      const multipleShabads: { type?: string; id?: number }[] = [];

      return {
        ...state,
        multipleShabads,
      };
    }

    case SET_MULTI_VIEW_PANEL: {
      const showMultiViewPanel = action.payload;
      return {
        ...state,
        showMultiViewPanel,
      };
    }

    case SET_SIDEBAR_OPEN: {
      const isSidebarOpen = action.payload;
      return {
        ...state,
        isSidebarOpen,
      };
    }

    case SET_POTHI_TOC_OPEN: {
      return {
        ...state,
        isPothiTocOpen: action.payload,
      };
    }

    case SET_SEARCH_PANEL_OPEN: {
      return {
        ...state,
        isSearchPanelOpen: action.payload,
      };
    }

    case SET_ERROR: {
      const error = action.payload;
      return {
        ...state,
        error,
      };
    }

    case SET_MODAL_OPENED: {
      const modalOpened = action.payload;
      return {
        ...state,
        modalOpened
      }
    }

    case SET_GURBANI_VERSES: {
      const gurbaniVerses = action.payload;
      return {
        ...state,
        gurbaniVerses
      };
    }

    case SET_READING_MODE: {
      const readingMode = action.payload || false;
      return {
        ...state,
        readingMode,
      };
    }

    default:
      return state;
  }
}
