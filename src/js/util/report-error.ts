import { ACTIONS, errorEvent } from '@/util/analytics';

// One place for "something threw and we caught it": the analytics event carries
// the message and the first stack frames (JSON.stringify(error) gave "{}"),
// and the console gets the full error.
export function reportError(where: string, error: unknown, info?: string): void {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error && error.stack ? error.stack.split('\n').slice(1, 4).join(' | ') : '';
  errorEvent({
    action: ACTIONS.GENERIC_ERROR,
    label: `${where}: ${message}${stack ? ` @ ${stack}` : ''}`.slice(0, 500),
  });
  // eslint-disable-next-line no-console
  console.error(`[${where}]`, error, info ?? '');
}

let installed = false;

// Promise rejections nobody handled used to vanish; now they are logged and
// reported the same way as render errors. Installed once per page.
export function installGlobalErrorLogging(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('unhandledrejection', (event) => {
    reportError('unhandled-rejection', event.reason);
  });
}
