import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export type HomepageBackgroundType = 'default' | 'predefined' | 'custom';

export interface HomepageBackgroundState {
  type: HomepageBackgroundType;
  /** For `predefined`, this is the key from the constants list. For
   *  `custom`, this is an IndexedDB key — the actual blob lives in IDB
   *  (`homepage-backgrounds` store) so we don't pin a multi-MB data
   *  URL into the persisted Redux tree. Empty when `default`. */
  value: string;
}

// Stable key the custom blob is stored under in IDB. Single-slot for
// now; bump to a per-upload uuid if/when multiple custom backgrounds
// are supported.
export const CUSTOM_BG_IDB_KEY = 'homepage-bg';

const initialState: HomepageBackgroundState = {
  type: 'default',
  value: '',
};

const homepageBackgroundSlice = createSlice({
  name: 'homepageBackground',
  initialState,
  reducers: {
    setPredefinedHomepageBackground(state, action: PayloadAction<string>) {
      state.type = 'predefined';
      state.value = action.payload;
    },
    setCustomHomepageBackground(state, action: PayloadAction<string>) {
      state.type = 'custom';
      state.value = action.payload;
    },
    clearHomepageBackground(state) {
      state.type = 'default';
      state.value = '';
    },
  },
});

export const {
  setPredefinedHomepageBackground,
  setCustomHomepageBackground,
  clearHomepageBackground,
} = homepageBackgroundSlice.actions;

export default homepageBackgroundSlice.reducer;
