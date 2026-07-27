import { trackEvent, normalizeName, parseLegacyLabel } from './track';

interface IEventArguments {
  category?: string;
  action: string | number;
  label?: string | number;
}

export const CATEGORIES = {
  CLICK: 'click',
  ERROR: 'error',
};

// Back-compat shims over the GA4 wrapper. The legacy UA model was
// (category, action, label); we map action -> GA4 event name and explode the
// packed label into structured params. Existing call sites work unchanged.

export const event = ({ category = CATEGORIES.CLICK, action, label }: IEventArguments) =>
  trackEvent(normalizeName(action), { ...parseLegacyLabel(label), event_category: category });

export const clickEvent = ({ action, label }: IEventArguments) =>
  trackEvent(normalizeName(action), parseLegacyLabel(label));

export const errorEvent = ({ action, label }: IEventArguments) =>
  trackEvent(normalizeName(action), { ...parseLegacyLabel(label), event_category: CATEGORIES.ERROR });
