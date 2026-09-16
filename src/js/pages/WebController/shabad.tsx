import React, { useCallback, useEffect, useRef } from 'react';
import { GurbaniVerseList, type GurbaniVerse } from '@khalisfoundation/sikhi-ui';

export interface ControllerVerse extends GurbaniVerse {
  [key: string]: unknown;
}

interface ShabadSocketMessage {
  host?: string;
  verseChange?: boolean;
  homeId?: number;
  highlight?: number;
}

interface ControllerShabadSocket {
  emit: (event: string, payload: unknown) => void;
  on: (event: string, cb: (data: ShabadSocketMessage) => void) => void;
}

interface ControllerShabadProps {
  data: {
    verses: ControllerVerse[];
    ceremonyInfo?: { ceremonyID?: number | string };
    baniInfo?: { baniID?: number | string };
  };
  highlight?: number;
  homeId?: number;
  socket: ControllerShabadSocket | null;
  controllerPin: number;
  resultType: string;
  onActiveVerseChange?: (verseId: number) => void;
}

const ControllerShabad: React.FC<ControllerShabadProps> = ({
  data,
  highlight,
  socket,
  controllerPin,
  resultType,
  onActiveVerseChange,
}) => {
  const [activeVerseId, setActiveVerseId] = React.useState<number | undefined>(highlight);

  useEffect(() => {
    setActiveVerseId(highlight);
  }, [highlight]);

  // Keep the latest callback in a ref so the socket listener is registered once
  // per socket (deps [socket]) rather than re-subscribing — and stacking a new
  // 'data' handler — on every parent render, since onActiveVerseChange is a
  // fresh inline arrow each render. The old code re-ran this effect constantly,
  // accumulating listeners (highlight jitter that worsened over a session).
  const onActiveVerseChangeRef = useRef(onActiveVerseChange);
  useEffect(() => {
    onActiveVerseChangeRef.current = onActiveVerseChange;
  }, [onActiveVerseChange]);

  useEffect(() => {
    if (!socket) return;
    socket.on('data', (d) => {
      if (d.host !== 'sttm-web' && d.verseChange && !d.homeId && d.highlight !== undefined) {
        setActiveVerseId(d.highlight);
        onActiveVerseChangeRef.current?.(d.highlight);
      }
    });
  }, [socket]);

  const handleVerseClick = useCallback(
    (verseId: number) => {
      const lineIndex = data.verses?.findIndex((v) => v.verseId === verseId) ?? -1;
      if (lineIndex < 0) return;
      const verse = data.verses[lineIndex];
      // Description-only rows (Anand Karaj section labels promoted from
      // <h1> HTML) carry synthetic verseIds (1, 2, 3, …) that collide with
      // real BaniDB verses on desktop. Treat the click as visual-only.
      if ((verse as { isDescription?: boolean }).isDescription) {
        setActiveVerseId(verseId);
        onActiveVerseChange?.(verseId);
        return;
      }
      const isItCeremony = data.ceremonyInfo;
      const isItBani = data.baniInfo;
      socket?.emit('data', {
        host: 'sttm-web',
        type: resultType,
        pin: controllerPin,
        ceremonyId: isItCeremony ? isItCeremony.ceremonyID : null,
        baniId: isItBani ? isItBani.baniID : null,
        shabadId: verse.shabadId,
        verseId,
        lineCount: lineIndex + 1,
      });
      setActiveVerseId(verseId);
      onActiveVerseChange?.(verseId);
    },
    [data, socket, controllerPin, resultType, onActiveVerseChange]
  );

  return (
    <div className="controller-shabad-list">
      <GurbaniVerseList
        verses={data.verses}
        unicode
        highlight={activeVerseId}
        fontSize={1.125}
        translationFontSize={0.8}
        transliterationFontSize={0.8}
        translationLanguages={[]}
        transliterationLanguages={[]}
        onVerseClick={handleVerseClick}
      />
    </div>
  );
};

export default ControllerShabad;
