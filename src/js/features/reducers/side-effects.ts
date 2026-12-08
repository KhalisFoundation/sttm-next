import { createListenerMiddleware, type UnknownAction } from '@reduxjs/toolkit';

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
  SET_TRANSLATION_LANGUAGES,
  SET_TRANSLITERATION_LANGUAGES,
  SET_STEEK_LANGUAGES,
  SET_LARIVAAR_ASSIST_STRENGTH,
  SET_DARK_MODE,
  SET_AUTO_SCROLL_MODE,
  SET_PARAGRAPH_MODE,
  SET_READING_MODE,
  SET_SEHAJ_PAATH_MODE,
  SET_VISRAAMS,
  SET_SPLIT_VIEW,
  SET_SG_BAANI_LENGTH,
  SET_PRESENT_VERSES_PER_PAGE,
  CHANGE_FONT,
  SET_MULTIPLE_SHABADS,
  CLEAR_MULTIPLE_SHABADS,
  REMOVE_MULTIPLE_SHABADS,
  SET_ENGLISH_TRANSLATION_LANGUAGES,
  SET_HINDI_TRANSLATION_LANGUAGES,
  TOGGLE_CARTOONIFIED_PAGES,
  SET_CARTOONIFIED_PAGES,
  TOGGLE_SHABAD_AUDIO_PLAYER,
  SET_SHABAD_AUDIO_PLAYER,
} from '../actions';
import {
  LOCAL_STORAGE_KEY_FOR_SPLIT_VIEW,
  LOCAL_STORAGE_KEY_FOR_READING_MODE,
  LOCAL_STORAGE_KEY_FOR_UNICODE,
  LOCAL_STORAGE_KEY_FOR_LARIVAAR,
  LOCAL_STORAGE_KEY_FOR_LARIVAAR_ASSIST,
  LOCAL_STORAGE_KEY_FOR_LARIVAAR_ASSIST_STRENGTH,
  LOCAL_STORAGE_KEY_FOR_DARK_MODE,
  LOCAL_STORAGE_KEY_FOR_AUTO_SCROLL_MODE,
  LOCAL_STORAGE_KEY_FOR_PARAGRAPH_MODE,
  LOCAL_STORAGE_KEY_FOR_VISRAAMS,
  LOCAL_STORAGE_KEY_FOR_IMMERSIVE_READING,
  LOCAL_STORAGE_KEY_FOR_VISRAAM_SOURCE,
  LOCAL_STORAGE_KEY_FOR_VISRAAMS_STYLE,
  LOCAL_STORAGE_KEY_FOR_FONT_SIZE,
  LOCAL_STORAGE_KEY_FOR_TRANSLATION_FONT_SIZE,
  LOCAL_STORAGE_KEY_FOR_TRANSLITERATION_FONT_SIZE,
  LOCAL_STORAGE_KEY_FOR_LINE_HEIGHT,
  LOCAL_STORAGE_KEY_FOR_FONT_FAMILY,
  LOCAL_STORAGE_KEY_FOR_TRANSLATION_LANGUAGES,
  LOCAL_STORAGE_KEY_FOR_STEEK_LANGUAGES,
  LOCAL_STORAGE_KEY_FOR_TRANSLITERATION_LANGUAGES,
  LOCAL_STORAGE_KEY_FOR_CENTER_ALIGN_VIEW,
  LOCAL_STORAGE_KEY_FOR_RIGHT_ALIGN_VIEW,
  LOCAL_STORAGE_KEY_FOR_SHABAD_WIDTH,
  LOCAL_STORAGE_KEY_FOR_SEHAJ_PAATH_MODE,
  LOCAL_STORAGE_KEY_FOR_SG_BAANI_LENGTH,
  LOCAL_STORAGE_KEY_FOR_PRESENT_VERSES_PER_PAGE,
  LOCAL_STORAGE_KEY_FOR_MULTIPLE_SHABADS,
  LOCAL_STORAGE_KEY_FOR_ENGLISH_TRANSLATION_LANGUAGES,
  LOCAL_STORAGE_KEY_FOR_HINDI_TRANSLATION_LANGUAGES,
  LOCAL_STORAGE_KEY_FOR_CARTOONIFIED_PAGES,
  LOCAL_STORAGE_KEY_FOR_SHABAD_AUDIO_PLAYER,
  LOCAL_STORAGE_KEY_FOR_MAHAAN_KOSH_TOOLTIP,
} from '@/constants';
import { saveToLocalStorage, clickEvent } from '@/util';

import type { LegacyState } from './initial-state';

// A toggle reports its new value to analytics as 1 or 0.
const reportToggle = (action: string, value: unknown) =>
  clickEvent({ action, label: value ? 1 : 0 });

// A boolean setter reports its new value as true or false.
const reportSetting = (action: string, value: unknown) =>
  clickEvent({ action, label: value ? true : false });

/**
 * The analytics events and localStorage writes for a legacy settings action.
 * They used to run inside the reducer; the store now runs them from a listener
 * right after the reducer, with the same keys, values and order.
 *
 * `prev` is the state before the action and `next` the state after it.
 */
export function runLegacySideEffects(
  action: UnknownAction,
  prev: LegacyState,
  next: LegacyState,
) {
  // Most actions carry a raw payload of any shape, as the reducer reads it.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const payload = (action as { payload?: any }).payload;

  switch (action.type) {
    case TOGGLE_TRANSLITERATION_OPTIONS:
      reportToggle(TOGGLE_TRANSLITERATION_OPTIONS, next.showTransliterationOptions);
      break;
    case TOGGLE_TRANSLATION_OPTIONS:
      reportToggle(TOGGLE_TRANSLATION_OPTIONS, next.showTranslationOptions);
      break;
    case TOGGLE_ADVANCED_OPTIONS:
      reportToggle(TOGGLE_ADVANCED_OPTIONS, next.showAdvancedOptions);
      break;
    case TOGGLE_SETTINGS_PANEL:
      reportToggle(TOGGLE_SETTINGS_PANEL, next.showSettingsPanel);
      break;
    case TOGGLE_KEYBOARD_SHORTCUTS_PANEL:
      reportToggle(TOGGLE_KEYBOARD_SHORTCUTS_PANEL, next.showKeyboardShortcutsPanel);
      break;
    case TOGGLE_DARK_MODE:
      clickEvent({ action: TOGGLE_DARK_MODE, label: 'shortcut' });
      break;

    case TOGGLE_MAHAAN_KOSH_TOOLTIP:
      reportToggle(TOGGLE_MAHAAN_KOSH_TOOLTIP, next.mahaanKoshTooltip);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_MAHAAN_KOSH_TOOLTIP, next.mahaanKoshTooltip);
      break;
    case TOGGLE_CARTOONIFIED_PAGES:
      reportToggle(TOGGLE_CARTOONIFIED_PAGES, next.showCartoonifiedPages);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_CARTOONIFIED_PAGES, next.showCartoonifiedPages);
      break;
    case TOGGLE_SHABAD_AUDIO_PLAYER:
      reportToggle(TOGGLE_SHABAD_AUDIO_PLAYER, next.showShabadAudioPlayer);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_SHABAD_AUDIO_PLAYER, next.showShabadAudioPlayer);
      break;
    case TOGGLE_AUTO_SCROLL_MODE:
      reportToggle(TOGGLE_AUTO_SCROLL_MODE, next.autoScrollMode);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_AUTO_SCROLL_MODE, next.autoScrollMode);
      break;
    case SET_SEHAJ_PAATH_MODE:
      clickEvent({ action: SET_SEHAJ_PAATH_MODE, label: payload });
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_SEHAJ_PAATH_MODE, payload);
      break;
    case TOGGLE_SEHAJ_PAATH_MODE:
      reportToggle(TOGGLE_SEHAJ_PAATH_MODE, next.sehajPaathMode);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_SEHAJ_PAATH_MODE, next.sehajPaathMode);
      break;
    case TOGGLE_PARAGRAPH_MODE:
      reportToggle(TOGGLE_PARAGRAPH_MODE, next.paragraphMode);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_PARAGRAPH_MODE, next.paragraphMode);
      break;
    case TOGGLE_READING_MODE:
      reportToggle(TOGGLE_READING_MODE, next.readingMode);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_READING_MODE, next.readingMode);
      break;
    case TOGGLE_VISRAAMS:
      reportToggle(TOGGLE_VISRAAMS, next.visraams);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_VISRAAMS, next.visraams);
      break;
    case TOGGLE_IMMERSIVE_READING:
      reportToggle(TOGGLE_IMMERSIVE_READING, next.immersiveReading);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_IMMERSIVE_READING, next.immersiveReading);
      break;
    case SET_VISRAAM_SOURCE:
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_VISRAAM_SOURCE, payload);
      break;
    case SET_VISRAAM_STYLE:
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_VISRAAMS_STYLE, payload);
      break;
    case TOGGLE_SPLIT_VIEW_OPTION:
      reportToggle(TOGGLE_SPLIT_VIEW_OPTION, next.splitView);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_SPLIT_VIEW, next.splitView);
      break;
    case TOGGLE_LARIVAAR_OPTION:
      reportToggle(TOGGLE_LARIVAAR_OPTION, next.larivaar);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_LARIVAAR_ASSIST, next.larivaarAssist);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_LARIVAAR, next.larivaar);
      break;
    case TOGGLE_LARIVAAR_ASSIST_OPTION:
      reportToggle(TOGGLE_LARIVAAR_ASSIST_OPTION, next.larivaarAssist);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_LARIVAAR_ASSIST, next.larivaarAssist);
      break;

    case SET_UNICODE:
      reportSetting(SET_UNICODE, next.unicode);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_UNICODE, next.unicode);
      break;
    // The size setters save the raw payload, and only when the size changed.
    case SET_FONT_SIZE:
      if (parseFloat(payload) !== prev.fontSize) {
        saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_FONT_SIZE, payload);
      }
      break;
    case SET_TRANSLATION_FONT_SIZE:
      if (parseFloat(payload) !== prev.translationFontSize) {
        saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_TRANSLATION_FONT_SIZE, payload);
      }
      break;
    case SET_TRANSLITERATION_FONT_SIZE:
      if (parseFloat(payload) !== prev.transliterationFontSize) {
        saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_TRANSLITERATION_FONT_SIZE, payload);
      }
      break;
    case SET_LINE_HEIGHT:
      if (parseFloat(payload) !== prev.lineHeight) {
        saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_LINE_HEIGHT, payload);
      }
      break;

    case SET_PRESENT_VERSES_PER_PAGE:
      clickEvent({ action: SET_PRESENT_VERSES_PER_PAGE, label: JSON.stringify(payload) });
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_PRESENT_VERSES_PER_PAGE, payload);
      break;
    case SET_SG_BAANI_LENGTH:
      clickEvent({ action: SET_SG_BAANI_LENGTH, label: JSON.stringify(payload) });
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_SG_BAANI_LENGTH, payload);
      break;
    case CHANGE_FONT:
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_UNICODE, next.unicode);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_FONT_FAMILY, payload);
      break;

    case SET_TRANSLATION_LANGUAGES:
      clickEvent({
        action: SET_TRANSLATION_LANGUAGES,
        label: JSON.stringify(next.translationLanguages),
      });
      saveToLocalStorage(
        LOCAL_STORAGE_KEY_FOR_TRANSLATION_LANGUAGES,
        JSON.stringify(next.translationLanguages),
      );
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_STEEK_LANGUAGES, JSON.stringify(next.steekLanguages));
      saveToLocalStorage(
        LOCAL_STORAGE_KEY_FOR_ENGLISH_TRANSLATION_LANGUAGES,
        JSON.stringify(next.englishTranslationLanguages),
      );
      saveToLocalStorage(
        LOCAL_STORAGE_KEY_FOR_HINDI_TRANSLATION_LANGUAGES,
        JSON.stringify(next.hindiTranslationLanguages),
      );
      break;
    case SET_STEEK_LANGUAGES:
      clickEvent({ action: SET_STEEK_LANGUAGES, label: JSON.stringify(next.steekLanguages) });
      saveToLocalStorage(
        LOCAL_STORAGE_KEY_FOR_TRANSLATION_LANGUAGES,
        JSON.stringify(next.translationLanguages),
      );
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_STEEK_LANGUAGES, JSON.stringify(next.steekLanguages));
      break;
    // These two have always reported under their localStorage key.
    case SET_ENGLISH_TRANSLATION_LANGUAGES:
      clickEvent({
        action: LOCAL_STORAGE_KEY_FOR_ENGLISH_TRANSLATION_LANGUAGES,
        label: JSON.stringify(next.englishTranslationLanguages),
      });
      saveToLocalStorage(
        LOCAL_STORAGE_KEY_FOR_TRANSLATION_LANGUAGES,
        JSON.stringify(next.translationLanguages),
      );
      saveToLocalStorage(
        LOCAL_STORAGE_KEY_FOR_ENGLISH_TRANSLATION_LANGUAGES,
        JSON.stringify(next.englishTranslationLanguages),
      );
      break;
    case SET_HINDI_TRANSLATION_LANGUAGES:
      clickEvent({
        action: LOCAL_STORAGE_KEY_FOR_HINDI_TRANSLATION_LANGUAGES,
        label: JSON.stringify(next.hindiTranslationLanguages),
      });
      saveToLocalStorage(
        LOCAL_STORAGE_KEY_FOR_TRANSLATION_LANGUAGES,
        JSON.stringify(next.translationLanguages),
      );
      saveToLocalStorage(
        LOCAL_STORAGE_KEY_FOR_HINDI_TRANSLATION_LANGUAGES,
        JSON.stringify(next.hindiTranslationLanguages),
      );
      break;
    case SET_LARIVAAR_ASSIST_STRENGTH:
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_LARIVAAR_ASSIST_STRENGTH, JSON.stringify(payload));
      break;
    case SET_TRANSLITERATION_LANGUAGES:
      clickEvent({
        action: SET_TRANSLITERATION_LANGUAGES,
        label: JSON.stringify(next.transliterationLanguages),
      });
      saveToLocalStorage(
        LOCAL_STORAGE_KEY_FOR_TRANSLITERATION_LANGUAGES,
        JSON.stringify(next.transliterationLanguages),
      );
      break;

    case SET_PARAGRAPH_MODE:
      reportSetting(SET_PARAGRAPH_MODE, payload);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_PARAGRAPH_MODE, payload);
      break;
    case SET_DARK_MODE:
      reportSetting(SET_DARK_MODE, next.darkMode);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_DARK_MODE, next.darkMode);
      break;
    case SET_CARTOONIFIED_PAGES:
      reportSetting(SET_CARTOONIFIED_PAGES, next.showCartoonifiedPages);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_CARTOONIFIED_PAGES, next.showCartoonifiedPages);
      break;
    case SET_SHABAD_AUDIO_PLAYER:
      reportSetting(SET_SHABAD_AUDIO_PLAYER, next.showShabadAudioPlayer);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_SHABAD_AUDIO_PLAYER, next.showShabadAudioPlayer);
      break;
    case SET_AUTO_SCROLL_MODE:
      reportSetting(SET_AUTO_SCROLL_MODE, next.autoScrollMode);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_AUTO_SCROLL_MODE, next.autoScrollMode);
      break;
    case SET_VISRAAMS:
      reportSetting(SET_VISRAAMS, next.visraams);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_VISRAAMS, next.visraams);
      break;
    case SET_SPLIT_VIEW:
      reportSetting(SET_SPLIT_VIEW, next.splitView);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_SPLIT_VIEW, next.splitView);
      break;
    case SET_READING_MODE:
      reportSetting(SET_READING_MODE, next.readingMode);
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_READING_MODE, next.readingMode);
      break;

    // Center and right alignment are mutually exclusive.
    case SET_CENTER_ALIGN_OPTION:
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_CENTER_ALIGN_VIEW, payload);
      if (payload) {
        saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_RIGHT_ALIGN_VIEW, false);
      }
      break;
    case SET_RIGHT_ALIGN_OPTION:
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_RIGHT_ALIGN_VIEW, payload);
      if (payload) {
        saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_CENTER_ALIGN_VIEW, false);
      }
      break;
    case SET_SHABAD_WIDTH:
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_SHABAD_WIDTH, next.shabadWidth);
      break;

    case SET_MULTIPLE_SHABADS:
    case REMOVE_MULTIPLE_SHABADS:
    case CLEAR_MULTIPLE_SHABADS:
      saveToLocalStorage(LOCAL_STORAGE_KEY_FOR_MULTIPLE_SHABADS, JSON.stringify(next.multipleShabads));
      break;

    default:
      break;
  }
}

/**
 * A listener middleware that runs `runLegacySideEffects` after every action.
 * The effect starts synchronously inside `dispatch`, as the reducer's calls did.
 */
export function createLegacySideEffectsMiddleware() {
  const listener = createListenerMiddleware();
  listener.startListening({
    predicate: () => true,
    effect: (action, api) => {
      runLegacySideEffects(
        action,
        api.getOriginalState() as LegacyState,
        api.getState() as LegacyState,
      );
    },
  });
  return listener.middleware;
}
