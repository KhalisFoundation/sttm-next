// Browser shims. Tests of server code (API routes) run in Jest's node
// environment, which has no window, and skip them.
if (typeof window !== 'undefined') {
  // Mock data and helper methods
  window.HTMLMediaElement.prototype.load = () => {
    /* do nothing */
  };
  window.HTMLMediaElement.prototype.play = () => {
    /* do nothing */
  };
  window.HTMLMediaElement.prototype.pause = () => {
    /* do nothing */
  };

  // jsdom has no PointerEvent, so fireEvent.pointerDown and friends would
  // dispatch a bare Event with no pointerId or coordinates.
  if (typeof window.PointerEvent === 'undefined') {
    window.PointerEvent = class PointerEvent extends window.MouseEvent {
      constructor(type, init = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
        this.pointerType = init.pointerType ?? 'mouse';
        this.isPrimary = init.isPrimary ?? false;
      }
    };
  }
}
