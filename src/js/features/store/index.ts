import { configureStore, type UnknownAction } from '@reduxjs/toolkit';
import createDebounce from 'redux-debounced';
import { persistStore, persistReducer, createTransform } from 'redux-persist';
import storage from 'redux-persist/lib/storage';

import reducer from '../reducers';
import { initialState, type LegacyState } from '../reducers/initial-state';
import { createLegacySideEffectsMiddleware } from '../reducers/side-effects';
import shortcutsReducer from '../shortcuts/shortcutsSlice';
import searchReducer, { type SearchState } from '../search/searchSlice';
import foldersReducer from '../folders/foldersSlice';
import pothiReducer from '../pothi/pothiSlice';
import homepageBackgroundReducer from '../homepageBackground/homepageBackgroundSlice';
import controllerReducer from '../controller/controllerSlice';
import controllerShortcutsReducer from '../controller/controllerShortcutsSlice';
import syncReducer from '../sync/syncSlice';

export { initialState };

const sliceReducers = {
  shortcuts: shortcutsReducer,
  search: searchReducer,
  folders: foldersReducer,
  pothi: pothiReducer,
  homepageBackground: homepageBackgroundReducer,
  controller: controllerReducer,
  controllerShortcuts: controllerShortcutsReducer,
  sync: syncReducer,
};

type SliceStates = {
  [K in keyof typeof sliceReducers]: ReturnType<(typeof sliceReducers)[K]>;
};

// The legacy settings stay flat at the root (state.darkMode,
// state.showMultiViewPanel, ...), with each slice under its own key
// (state.shortcuts, state.search, ...). combineReducers can't hold flat keys
// next to slices, so the two are merged here.
function rootReducer(
  state: (LegacyState & Partial<SliceStates>) | undefined,
  action: UnknownAction,
): LegacyState & SliceStates {
  return {
    ...reducer(state, action),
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

const persistConfig = {
  key: 'sttm',
  storage,
  whitelist: ['shortcuts', 'search', 'folders', 'pothi', 'homepageBackground', 'controllerShortcuts'],
  transforms: [searchTabIsNotPersisted],
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

const store = configureStore({
  reducer: persistedReducer,
  // The legacy settings come from localStorage; each slice starts from its own
  // initial state.
  preloadedState: initialState as ReturnType<typeof persistedReducer>,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      // The development-only checks are off for now: the legacy state holds
      // API data and redux-persist dispatches functions, so they would report
      // on every page. Turning them on is a follow-up.
      immutableCheck: false,
      serializableCheck: false,
      actionCreatorCheck: false,
    }).prepend(createDebounce(), createLegacySideEffectsMiddleware()),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = typeof store.dispatch;

export default store;
