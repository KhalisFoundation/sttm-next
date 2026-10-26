import React, { useEffect } from 'react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useSelector, useDispatch } from 'react-redux';
import { SET_ERROR } from '@/features/actions';
import { showToast } from '@/util';

// Bridges Redux `state.error` to the in-app toast system. Errors arrive
// from disparate handlers via `dispatch({ type: SET_ERROR, payload })`;
// this surfaces them as a top-right error toast and clears the slice
// once the toast is up so the same error doesn't fire twice.
const NotifierContent = () => {
  const error = useSelector((state: { error?: { title?: string } }) => state.error);
  const dispatch = useDispatch();

  useEffect(() => {
    if (!error?.title) return;
    showToast(error.title, 4000, 'error').then(() => {
      // showToast resolves after auto-dismiss; do nothing — we cleared
      // the slice as soon as we showed the toast (below) so it can't
      // re-trigger.
    });
    dispatch({ type: SET_ERROR, payload: { title: '', message: '' } });
  }, [error?.title]);

  return null;
};

// Same as AppSidebar: rendered outside the page's error screen, guards itself.
export const Notifier = () => (
  <ErrorBoundary name="notifier">
    <NotifierContent />
  </ErrorBoundary>
);
