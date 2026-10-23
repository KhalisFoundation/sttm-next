'use client';

import React, { useEffect } from 'react';

import { reportError } from '@/util/report-error';
import { clearSavedData } from '@/util/localstorage/clear-saved-data';

// Catches whatever escapes the page's own boundaries (the providers, a page
// shell). Deliberately dependency-free: the Redux store or the theme may be
// what failed.
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportError('route', error);
  }, [error]);

  return (
    <div className="error-message error-message--page">
      <div>
        <h3>ਵਾਹਿਗੁਰੂ! Something went wrong</h3>
        <section>
          <p>This page hit a problem it couldn&apos;t recover from. Reloading usually fixes it.</p>
          <p className="error-message__actions">
            <button type="button" className="error-message__button" onClick={() => reset()}>
              Try again
            </button>
            <button type="button" className="error-message__button" onClick={() => window.location.reload()}>
              Reload
            </button>
            <button
              type="button"
              className="error-message__button error-message__button--quiet"
              onClick={() => {
                clearSavedData();
                window.location.reload();
              }}
            >
              Clear saved data and reload
            </button>
          </p>
        </section>
      </div>
    </div>
  );
}
