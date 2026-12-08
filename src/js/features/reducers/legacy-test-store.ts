import { configureStore } from '@reduxjs/toolkit';

import reducer from '.';
import type { LegacyState } from './initial-state';
import { createLegacySideEffectsMiddleware } from './side-effects';

/**
 * For tests: a store with just the legacy settings reducer and its
 * side-effects middleware, so a dispatch saves to localStorage and reports to
 * analytics as it does in the app store. `state` may hold only the keys a test
 * needs.
 */
export const createLegacyTestStore = (state: Record<string, unknown> = {}) =>
  configureStore({
    reducer,
    preloadedState: state as LegacyState,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        immutableCheck: false,
        serializableCheck: false,
        actionCreatorCheck: false,
      }).prepend(createLegacySideEffectsMiddleware()),
  });
