import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Box, Icon, PrimaryButton, ProgressBar } from '@sikhi-ui/core';

import { toFixedFloat } from '../util/numbers';
import { setAutoScrolling, toggleAutoScrollMode } from '@/features/actions';
import { clickEvent, trackEvent, ACTIONS } from '@/util/analytics';

type HideSliderScreenSize = 'never' | 'mobile' | 'tablet' | 'desktop';

interface AutoScrollControlProps {
  hideSliderScreenSize?: HideSliderScreenSize;
  isControlsAlwaysVisible?: boolean;
}

const MAX_SPEED = 100;
const MIN_SPEED = 1;
const SCROLL_THRESHOLD = 3.33;

// Module-level scroll engine. We can render multiple AutoScrollControl
// instances (the standalone floating host stays mounted while a second
// copy lives inside the merged FatehTabs panel). Each instance unmounts
// independently — most notably the merged copy unmounts whenever the
// user switches to the Audio tab — so the RAF loop cannot live on a
// component ref or it would die mid-scroll. Keeping it here means one
// engine drives scrolling regardless of which instances are mounted.
type EngineDispatch = (action: unknown) => void;
const engine = {
  rafId: 0,
  nextPos: 0,
  maxScroll: 0,
  speed: 30,
  loop: false,
  isLoadingAng: false,
  dispatch: null as EngineDispatch | null,
  listenersAttached: false,
  mountedInstances: 0,
};

// Read/write the shared engine speed so other surfaces (e.g. the settings
// Audio Controls panel) can drive auto-scroll speed without owning the engine.
export const getAutoScrollSpeed = () => engine.speed;
export const setAutoScrollSpeed = (speed: number) => {
  engine.speed = speed;
};

const recomputeMaxScroll = () => {
  engine.maxScroll =
    document.documentElement.scrollHeight - window.innerHeight;
};

const tick = () => {
  if (!engine.rafId) return;

  const scrollY = window.pageYOffset || document.documentElement.scrollTop;

  if (scrollY >= engine.maxScroll && !engine.isLoadingAng) {
    recomputeMaxScroll();
    if (engine.maxScroll <= scrollY) {
      const shouldLoop = engine.loop;
      stopEngine();
      if (shouldLoop) {
        window.scrollTo(0, 0);
        setTimeout(startEngine, 1000);
      }
      return;
    }
  }

  const movement = toFixedFloat(
    0.1 + (engine.speed / 100) * SCROLL_THRESHOLD,
    2,
  );

  // Accumulate sub-pixel movement across frames. Math.round only steps
  // by 1px, so without this the loop floors back to the same position
  // every frame at low speeds and never advances. Resync whenever the
  // user (or some other source) has scrolled away from the accumulator.
  if (Math.abs(engine.nextPos - scrollY) > 2) engine.nextPos = scrollY;
  engine.nextPos += movement;
  window.scrollTo(0, Math.round(engine.nextPos));

  engine.rafId = requestAnimationFrame(tick);
};

function startEngine() {
  if (engine.rafId) return;
  engine.nextPos =
    window.pageYOffset || document.documentElement.scrollTop;
  recomputeMaxScroll();
  engine.rafId = requestAnimationFrame(tick);
  if (engine.dispatch) engine.dispatch(setAutoScrolling(true));
}

function stopEngine() {
  if (engine.rafId) {
    cancelAnimationFrame(engine.rafId);
    engine.rafId = 0;
  }
  if (engine.dispatch) engine.dispatch(setAutoScrolling(false));
}

const handleScrollbarClick = (e: MouseEvent) => {
  const isScrollbarClicked =
    window.innerWidth >= e.pageX && e.pageX >= document.body.scrollWidth;
  if (isScrollbarClicked) {
    e.preventDefault();
    e.stopPropagation();
    stopEngine();
  }
};
const onUserScroll = () => stopEngine();

const attachEngineListeners = () => {
  if (engine.listenersAttached) return;
  engine.listenersAttached = true;
  window.addEventListener('mousedown', handleScrollbarClick);
  window.addEventListener('touchmove', onUserScroll);
  window.addEventListener('wheel', onUserScroll);
};

const detachEngineListeners = () => {
  if (!engine.listenersAttached) return;
  engine.listenersAttached = false;
  window.removeEventListener('mousedown', handleScrollbarClick);
  window.removeEventListener('touchmove', onUserScroll);
  window.removeEventListener('wheel', onUserScroll);
};

// Test-only escape hatch: the singleton engine survives across tests in
// Jest just like it would across page navigation, so test setups need a
// way to reset it to a clean state.
export const __resetAutoScrollEngineForTests = () => {
  if (engine.rafId) cancelAnimationFrame(engine.rafId);
  detachEngineListeners();
  engine.rafId = 0;
  engine.nextPos = 0;
  engine.maxScroll = 0;
  engine.speed = 30;
  engine.loop = false;
  engine.isLoadingAng = false;
  engine.dispatch = null;
  engine.mountedInstances = 0;
};

const AutoScrollControl: React.FC<AutoScrollControlProps> = ({
  hideSliderScreenSize = 'never',
  isControlsAlwaysVisible = true,
}) => {
  const dispatch = useDispatch();
  const isAutoScrolling = useSelector(
    (state: { isAutoScrolling?: boolean }) => Boolean(state.isAutoScrolling),
  );
  const isLoadingAng = useSelector(
    (state: { isLoadingAng?: boolean }) => Boolean(state.isLoadingAng),
  );

  const [scrollingSpeed, setScrollingSpeed] = useState(engine.speed);
  const [autoScrollLoopMode, setAutoScrollLoopMode] = useState(engine.loop);
  const slidingRef = useRef(false);

  // Mirror UI state into the module engine so any instance can drive it.
  useEffect(() => { engine.speed = scrollingSpeed; }, [scrollingSpeed]);
  useEffect(() => { engine.loop = autoScrollLoopMode; }, [autoScrollLoopMode]);
  useEffect(() => { engine.isLoadingAng = isLoadingAng; }, [isLoadingAng]);
  useEffect(() => { engine.dispatch = dispatch as EngineDispatch; }, [dispatch]);

  const toggleAutoScrollState = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (isAutoScrolling) {
        clickEvent({ action: ACTIONS.AUTOSCROLL_TOGGLED, label: 'off' });
        stopEngine();
      } else {
        clickEvent({ action: ACTIONS.AUTOSCROLL_TOGGLED, label: 'on' });
        startEngine();
      }
    },
    [isAutoScrolling],
  );

  const handleScrollSpeedChange = useCallback((newSpeed: number, track = false) => {
    if (!slidingRef.current) {
      requestAnimationFrame(() => {
        setScrollingSpeed(newSpeed);
        // Slider path fires here (at the settled value) so continuous drag
        // emits one event per frame rather than per raw onChange; the ± buttons
        // pass track=false since they already fire on click.
        if (track) trackEvent(ACTIONS.AUTOSCROLL_SPEED_CHANGED, { speed: newSpeed });
        slidingRef.current = false;
      });
      slidingRef.current = true;
    }
  }, []);

  const setSpeed = useCallback(
    (operation: 'increment' | 'decrement') => () => {
      const current = engine.speed;
      const next =
        operation === 'increment'
          ? Math.min(current + 10, MAX_SPEED)
          : Math.max(current - 10, MIN_SPEED);
      clickEvent({ action: ACTIONS.AUTOSCROLL_SPEED_CHANGED, label: String(next) });
      handleScrollSpeedChange(next);
    },
    [handleScrollSpeedChange],
  );

  const toggleLoopMode = useCallback(() => {
    setAutoScrollLoopMode((v) => {
      clickEvent({ action: ACTIONS.AUTOSCROLL_LOOP_TOGGLED, label: v ? 'off' : 'on' });
      return !v;
    });
  }, []);

  // Mount tracking: attach global listeners + body class on the first
  // instance, stop the engine + tear down on the last unmount. Per-
  // instance unmounts (e.g. switching FatehTabs away from auto-scroll)
  // are no-ops, so the RAF survives.
  useEffect(() => {
    engine.mountedInstances += 1;
    if (engine.mountedInstances === 1) {
      attachEngineListeners();
      document.body.classList.add('autoscroll-mode');
    }
    return () => {
      engine.mountedInstances -= 1;
      if (engine.mountedInstances === 0) {
        stopEngine();
        detachEngineListeners();
        document.body.classList.remove('autoscroll-mode');
      }
    };
  }, []);

  const hideSliderClass =
    hideSliderScreenSize === 'never'
      ? ''
      : `auto-scroll-control__track--hide-${hideSliderScreenSize}`;
  const isShowControls = isControlsAlwaysVisible || isAutoScrolling;

  return (
    <Box
      variant="glass"
      className="auto-scroll-control"
    >
      <PrimaryButton
        variant="plain"
        mode="icon"
        size="sm"
        aria-label="Close auto-scroll"
        className="auto-scroll-control__close"
        onClick={() => dispatch(toggleAutoScrollMode())}
      >
        <Icon name="x-circle-solid" className="sui-icon--base" />
      </PrimaryButton>
      <label className="auto-scroll-control__label">
        Speed {`(${scrollingSpeed})`}
      </label>
      <div className="auto-scroll-control__row">
        <div
          className={`auto-scroll-control__panel auto-scroll-control__panel--${
            isShowControls ? 'visible' : 'hidden'
          }`}
        >
          <div className="auto-scroll-control__slider">
            <PrimaryButton
              variant={autoScrollLoopMode ? 'default' : 'plain'}
              mode="icon"
              size="xs"
              aria-label="Toggle loop"
              aria-pressed={autoScrollLoopMode}
              className="auto-scroll-control__loop-btn"
              onClick={toggleLoopMode}
            >
              <Icon name="refresh" className="sui-icon--sm" />
            </PrimaryButton>
            <PrimaryButton
              variant="plain"
              mode="icon"
              size="xs"
              aria-label="Decrease speed"
              className="auto-scroll-control__speed-btn"
              onClick={setSpeed('decrement')}
            >
              <Icon name="minus" className="sui-icon--sm" />
            </PrimaryButton>
            <div className={`auto-scroll-control__track ${hideSliderClass}`.trim()}>
              <ProgressBar
                value={scrollingSpeed}
                min={MIN_SPEED}
                max={MAX_SPEED}
                step={1}
                onChange={(newSpeed: number) => handleScrollSpeedChange(newSpeed, true)}
                aria-label="Auto-scroll speed"
              />
            </div>
            <PrimaryButton
              variant="plain"
              mode="icon"
              size="xs"
              aria-label="Increase speed"
              className="auto-scroll-control__speed-btn"
              onClick={setSpeed('increment')}
            >
              <Icon name="plus" className="sui-icon--sm" />
            </PrimaryButton>
          </div>
        </div>
        <PrimaryButton
          variant="link"
          shape="circle"
          mode="icon"
          size="sm"
          aria-label={isAutoScrolling ? 'Pause auto-scroll' : 'Start auto-scroll'}
          className={`auto-scroll-control__play-btn auto-scroll-control__play-btn--${
            isAutoScrolling ? 'pause' : 'play'
          }`}
          onClick={toggleAutoScrollState}
        >
          <Icon
            name={isAutoScrolling ? 'pause-solid' : 'play-solid'}
            className="sui-icon--base"
          />
        </PrimaryButton>
      </div>
    </Box>
  );
};

export default AutoScrollControl;
