'use client';

import React, { useEffect } from 'react';

import { reportError } from '@/util/report-error';
import { clearSavedData } from '@/util/localstorage/clear-saved-data';

// Last resort when the root layout itself fails: this replaces the whole
// document, so it carries its own html/body and inline styles.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    reportError('global', error);
  }, [error]);

  const button: React.CSSProperties = {
    font: 'inherit',
    padding: '10px 18px',
    marginRight: 12,
    borderRadius: 999,
    border: '1px solid #c9c9c9',
    background: '#fff',
    cursor: 'pointer',
  };

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', color: '#222', background: '#fff' }}>
        <div style={{ padding: '10vh 5vw', maxWidth: 640 }}>
          <h3>ਵਾਹਿਗੁਰੂ! Something went wrong</h3>
          <p>SikhiToTheMax couldn&apos;t start. Reloading usually fixes it.</p>
          <p>
            <button type="button" style={button} onClick={() => window.location.reload()}>
              Reload
            </button>
            <button
              type="button"
              style={button}
              onClick={() => {
                clearSavedData();
                window.location.reload();
              }}
            >
              Clear saved data and reload
            </button>
          </p>
        </div>
      </body>
    </html>
  );
}
