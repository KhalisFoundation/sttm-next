import { isShowAutoScrollRoute } from '../is-show-auto-scroll-route';
import { isShowFullscreenRoute } from '../is-show-fullscreen-route';
import { isShowSettingsRoute } from '../is-show-settings-route';

// Multi View with banis reads like Multi View on the shabad page, so it gets
// the same reading controls.
describe.each([
  ['full screen', isShowFullscreenRoute],
  ['auto-scroll', isShowAutoScrollRoute],
  ['reading settings', isShowSettingsRoute],
])('%s', (_name, isShown) => {
  it('is offered on the shabad page and on Multi View', () => {
    expect(isShown('/shabad')).toBe(true);
    expect(isShown('/multi-view')).toBe(true);
  });
});
