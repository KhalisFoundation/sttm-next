import React from 'react';
import { Badge } from '@khalisfoundation/sikhi-ui';
import { clickEvent, ACTIONS } from '@/util/analytics';

export type HistoryType = 'shabad' | 'bani' | 'ceremony';

export interface HistoryEntry {
  id: number;
  type: HistoryType;
  label: string;
  addedAt: number;
}

interface HistoryListProps {
  items: HistoryEntry[];
  socket?: { emit: (event: string, payload: unknown) => void } | null;
  controllerPin?: number;
  onShabadOpen?: (shabadId: number) => void;
  onBaniSelect?: (baniId: number) => void;
  onCeremonySelect?: (ceremonyId: number) => void;
  onClose?: () => void;
}

const TYPE_LABEL: Record<HistoryType, string> = {
  shabad: 'Shabad',
  bani: 'Bani',
  ceremony: 'Ceremony',
};

const TYPE_VARIANT: Record<HistoryType, 'default' | 'secondary' | 'warning'> = {
  shabad: 'default',
  bani: 'secondary',
  ceremony: 'warning',
};

export const HistoryList: React.FC<HistoryListProps> = ({
  items,
  socket,
  controllerPin,
  onShabadOpen,
  onBaniSelect,
  onCeremonySelect,
  onClose,
}) => {
  const handleOpen = (entry: HistoryEntry) => {
    clickEvent({
      action: ACTIONS.CONTROLLER_HISTORY_ITEM_CLICKED,
      label: `${entry.type}:${entry.id}`,
    });
    if (entry.type === 'shabad') {
      socket?.emit('data', {
        host: 'sttm-web',
        type: 'shabad',
        pin: controllerPin,
        shabadId: entry.id,
      });
      onShabadOpen?.(entry.id);
    } else if (entry.type === 'bani') {
      socket?.emit('data', {
        host: 'sttm-web',
        type: 'bani',
        pin: controllerPin,
        baniId: entry.id,
      });
      onBaniSelect?.(entry.id);
    } else if (entry.type === 'ceremony') {
      socket?.emit('data', {
        host: 'sttm-web',
        type: 'ceremony',
        pin: controllerPin,
        ceremonyId: entry.id,
      });
      onCeremonySelect?.(entry.id);
    }
    onClose?.();
  };

  if (items.length === 0) {
    return (
      <div className="bani-list">
        <p className="history-list__empty">No recent shabads or banis yet.</p>
      </div>
    );
  }

  return (
    <div className="bani-list">
      <ul className="bani-list__items">
        {items.map((entry) => (
          <li
            key={`${entry.type}-${entry.id}`}
            className="bani-list__item history-list__item"
            onClick={() => handleOpen(entry)}
          >
            {/* A button for the keyboard; its click reaches the row's handler. */}
            <button type="button" className="bani-list__row-button">
              <Badge variant={TYPE_VARIANT[entry.type]} size="xs" shape="pill">
                {TYPE_LABEL[entry.type]}
              </Badge>
              <span className="gurbani-font">{entry.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default HistoryList;
