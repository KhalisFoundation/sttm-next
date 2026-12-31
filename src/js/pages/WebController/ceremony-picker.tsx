import React, { useState } from 'react';
import { Badge } from '@khalisfoundation/sikhi-ui';
import { clickEvent, ACTIONS } from '@/util/analytics';
import { useCeremonies, type Ceremony } from './use-ceremonies';
import ControllerListSkeleton from './ControllerListSkeleton';

const VISIBLE_IDS: number[] = [1, 3, 5];

// Akhand Path Bhog ships in two API rows: id 5 with Raagmala, id 6 without.
// The picker only surfaces id 5 — toggling the inline switch swaps to id 6
// on emit so the operator can pick the version they want to project.
const RAAGMALA_BASE_ID = 5;
const RAAGMALA_OFF_ID = 6;

interface CeremonyPickerProps {
  socket: { emit: (event: string, payload: unknown) => void } | null;
  controllerPin: number;
  onCeremonySelect?: (ceremonyId: number) => void;
}

export const CeremonyPicker: React.FC<CeremonyPickerProps> = ({
  socket,
  controllerPin,
  onCeremonySelect,
}) => {
  const { ceremonies, isLoading } = useCeremonies();
  const [raagmalaOn, setRaagmalaOn] = useState(true);

  if (isLoading) {
    return (
      <div className="bani-list">
        <ControllerListSkeleton count={VISIBLE_IDS.length} rowHeight={36} />
      </div>
    );
  }

  const visible: Ceremony[] = (ceremonies ?? []).filter((c) =>
    VISIBLE_IDS.includes(c.ID)
  );

  const handleClick = (ceremony: Ceremony) => {
    // For the Akhand Path Bhog row, send id 6 instead of 5 when the
    // operator has disabled Raagmala.
    const targetId =
      ceremony.ID === RAAGMALA_BASE_ID && !raagmalaOn ? RAAGMALA_OFF_ID : ceremony.ID;
    clickEvent({
      action: ACTIONS.CONTROLLER_CEREMONY_SELECTED,
      label: String(targetId),
    });
    socket?.emit('data', {
      host: 'sttm-web',
      type: 'ceremony',
      ceremonyId: targetId,
      pin: controllerPin,
    });
    onCeremonySelect?.(targetId);
  };

  return (
    <div className="bani-list">
      <ul className="bani-list__items">
        {visible.map((ceremony) => {
          const isAkhand = ceremony.ID === RAAGMALA_BASE_ID;
          return (
            <li
              key={ceremony.token}
              className="bani-list__item ceremony-picker__item"
              onClick={() => handleClick(ceremony)}
            >
              {/* A button for the keyboard; its click reaches the row's handler. */}
              <button type="button" className="bani-list__row-button">
                {ceremony.gurmukhiUni}
              </button>
              {isAkhand && (
                <button
                  type="button"
                  className="ceremony-picker__raagmala-toggle"
                  aria-pressed={raagmalaOn}
                  onClick={(e) => {
                    e.stopPropagation();
                    setRaagmalaOn((v) => {
                      clickEvent({
                        action: ACTIONS.CONTROLLER_RAAGMALA_TOGGLED,
                        label: v ? 'off' : 'on',
                      });
                      return !v;
                    });
                  }}
                >
                  <Badge
                    variant={raagmalaOn ? 'secondary' : 'muted'}
                    size="xs"
                    shape="pill"
                  >
                    Raagmala {raagmalaOn ? 'On' : 'Off'}
                  </Badge>
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default CeremonyPicker;
