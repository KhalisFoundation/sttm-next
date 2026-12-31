import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  CustomShabadData,
  CustomBaaniData,
  customShabadId,
  customBaaniId,
  getDefaultEnabledIds,
} from '@/pages/Home/shortcut-types';

export interface ShortcutsState {
  enabledIds: string[];
  customShabads: CustomShabadData[];
  customBaanis: CustomBaaniData[];
}

const initialState: ShortcutsState = {
  enabledIds: getDefaultEnabledIds(),
  customShabads: [],
  customBaanis: [],
};

const shortcutsSlice = createSlice({
  name: 'shortcuts',
  initialState,
  reducers: {
    addEnabledId(state, action: PayloadAction<string>) {
      if (!state.enabledIds.includes(action.payload)) {
        state.enabledIds.push(action.payload);
      }
    },
    removeEnabledId(state, action: PayloadAction<string>) {
      state.enabledIds = state.enabledIds.filter((id) => id !== action.payload);
    },
    addCustomShabad(state, action: PayloadAction<CustomShabadData>) {
      const data = action.payload;
      if (state.customShabads.some((d) => d.shabadId === data.shabadId)) return;
      state.customShabads.push(data);
      const id = customShabadId(data.shabadId);
      if (!state.enabledIds.includes(id)) {
        state.enabledIds.push(id);
      }
    },
    removeCustomShabad(state, action: PayloadAction<string>) {
      const id = action.payload;
      state.enabledIds = state.enabledIds.filter((eid) => eid !== id);
      state.customShabads = state.customShabads.filter(
        (d) => customShabadId(d.shabadId) !== id
      );
    },
    addCustomBaani(state, action: PayloadAction<CustomBaaniData>) {
      const data = action.payload;
      if (state.customBaanis.some((d) => d.baaniId === data.baaniId)) return;
      state.customBaanis.push(data);
      const id = customBaaniId(data.baaniId);
      if (!state.enabledIds.includes(id)) {
        state.enabledIds.push(id);
      }
    },
    removeCustomBaani(state, action: PayloadAction<string>) {
      const id = action.payload;
      state.enabledIds = state.enabledIds.filter((eid) => eid !== id);
      state.customBaanis = state.customBaanis.filter(
        (d) => customBaaniId(d.baaniId) !== id
      );
    },
    resetShortcuts(state) {
      state.enabledIds = getDefaultEnabledIds();
      state.customShabads = [];
      state.customBaanis = [];
    },
    reorderEnabledIds(state, action: PayloadAction<string[]>) {
      state.enabledIds = action.payload;
    },
    hydrateShortcuts(_state, action: PayloadAction<ShortcutsState>) {
      return action.payload;
    },
  },
});

export const {
  addEnabledId,
  removeEnabledId,
  reorderEnabledIds,
  addCustomShabad,
  removeCustomShabad,
  addCustomBaani,
  removeCustomBaani,
  resetShortcuts,
  hydrateShortcuts,
} = shortcutsSlice.actions;

export default shortcutsSlice.reducer;
