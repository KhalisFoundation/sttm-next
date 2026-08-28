'use client';

import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { usePathname } from 'next/navigation';
import { Toggle, Range } from '@sikhi-ui/core';

import {
  toggleSplitViewOption,
  toggleReadingMode,
  toggleSehajPaathMode,
  toggleImmersiveReading,
  toggleAutoScrollMode,
  setReadingMode,
  setSehajPaathMode,
  setSplitView,
} from '@/features/actions';
import { getAutoScrollSpeed, setAutoScrollSpeed } from '@/components/AutoScrollControl';
import { isShowSehajPaathModeRoute } from '@/util';
import { trackEvent, ACTIONS } from '@/util/analytics';

const MIN_SPEED = 1;
const MAX_SPEED = 100;

interface ReadingModeProps {
  className?: string;
}

// "Reading Mode" settings panel: split-view and the reading / Akhand Paath
// and immersive options.
export const ReadingMode: React.FC<ReadingModeProps> = ({ className }) => {
  const dispatch = useDispatch();
  const pathname = usePathname() ?? '/';
  const isShowSehajPaathMode = isShowSehajPaathModeRoute(pathname);

  const splitView = useSelector((state: { splitView: boolean }) => state.splitView);
  const readingMode = useSelector((state: { readingMode: boolean }) => state.readingMode);
  const sehajPaathMode = useSelector((state: { sehajPaathMode: boolean }) => state.sehajPaathMode);
  const immersiveReading = useSelector(
    (state: { immersiveReading: boolean }) => state.immersiveReading,
  );
  const autoScrollMode = useSelector((state: { autoScrollMode: boolean }) => state.autoScrollMode);
  const [speed, setSpeed] = useState(getAutoScrollSpeed());

  const handleSpeedChange = (value: number) => {
    setSpeed(value);
    setAutoScrollSpeed(value);
    trackEvent(ACTIONS.AUTOSCROLL_SPEED_CHANGED, { speed: value, source: 'reading_mode' });
  };

  const handleReading = () => {
    dispatch(toggleReadingMode());
    dispatch(setSplitView(false));
    dispatch(setSehajPaathMode(false));
  };

  const handleAkhandPaath = () => {
    dispatch(toggleSehajPaathMode());
    dispatch(setReadingMode(false));
    dispatch(setSplitView(false));
  };

  return (
    <div className={['reading-mode-settings', className].filter(Boolean).join(' ')}>
      <section className="reading-mode-settings__group">
        <Toggle
          label="Split View"
          labelPosition="left"
          size="md"
          checked={splitView}
          onChange={() => dispatch(toggleSplitViewOption())}
        />
        {isShowSehajPaathMode ? (
          <Toggle
            label="Reading [Akhand Paath]"
            labelPosition="left"
            size="md"
            checked={sehajPaathMode}
            onChange={handleAkhandPaath}
          />
        ) : (
          <Toggle
            label="Reading"
            labelPosition="left"
            size="md"
            checked={readingMode}
            onChange={handleReading}
          />
        )}
        <Toggle
          label="Immersive Mode"
          labelPosition="left"
          size="md"
          checked={immersiveReading}
          onChange={() => dispatch(toggleImmersiveReading())}
        />
        <Toggle
          label="Auto Scroll"
          labelPosition="left"
          size="md"
          checked={autoScrollMode}
          onChange={() => dispatch(toggleAutoScrollMode())}
        />
        <div className="reading-mode-settings__row">
          <span className="reading-mode-settings__label">Auto Scroll Speed</span>
          <Range
            value={speed}
            min={MIN_SPEED}
            max={MAX_SPEED}
            step={1}
            visualStep={20}
            onChange={handleSpeedChange}
            aria-label="Auto scroll speed"
          />
        </div>
      </section>
    </div>
  );
};
