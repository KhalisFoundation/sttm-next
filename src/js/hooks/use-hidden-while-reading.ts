import { useEffect, useState } from 'react';

// Scroll distance that counts as a real move, so small jitters are ignored.
const MIN_SCROLL_PX = 8;
// Always shown this close to the top of the page.
const TOP_OFFSET_PX = 80;

/**
 * True while the person scrolls down to read. Scrolling up or tapping the
 * screen turns it off, and the next scroll down turns it on again.
 *
 * sikhi-ui's `useHideOnScroll` only follows the scroll direction, so after a tap
 * it would not hide again until the person had scrolled up first.
 */
export const useHiddenWhileReading = (): boolean => {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;

    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY) < MIN_SCROLL_PX) return;
      setHidden(y > TOP_OFFSET_PX && y > lastY);
      lastY = y;
    };
    // `pointerup` rather than `click`: iOS Safari sends no click for a tap on
    // plain text. A touch that scrolls ends in `pointercancel` instead.
    const onTap = () => setHidden(false);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointerup', onTap, { capture: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointerup', onTap, { capture: true });
    };
  }, []);

  return hidden;
};
