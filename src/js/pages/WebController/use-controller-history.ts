import React from 'react';
import type { HistoryEntry, HistoryType } from './history-list';

const MAX_HISTORY = 50;

export const useControllerHistory = () => {
  const [historyItems, setHistoryItems] = React.useState<HistoryEntry[]>([]);

  const addHistoryEntry = React.useCallback(
    (id: number, type: HistoryType, label: string) => {
      setHistoryItems((prev) => {
        const filtered = prev.filter((it) => !(it.id === id && it.type === type));
        const next = [{ id, type, label, addedAt: Date.now() }, ...filtered];
        return next.length > MAX_HISTORY ? next.slice(0, MAX_HISTORY) : next;
      });
      // NOTE: we deliberately do NOT broadcast `type: 'history'` over the socket
      // yet. The currently-released STTM Desktop dispatches an incoming control
      // message as `listenerActions[socketData.type](socketData)` with no guard,
      // so a type it doesn't know — `history` is web-only; the old web never sent
      // it — resolves to `undefined(...)` and crashes the desktop the moment a
      // shabad/bani/ceremony is selected. History sync is web↔web only (no
      // desktop version emits or consumes it), so suppressing the emit costs
      // nothing user-facing while keeping the local history list working.
      // Re-enable this once the guarded desktop (which ignores unknown types)
      // is released. See KhalisFoundation/sttm-next controller work + the
      // desktop `use-socket-listeners` handler guard.
    },
    []
  );

  const handleIncomingHistory = React.useCallback((message: {
    action: 'sync' | 'add' | 'remove' | 'clear';
    entries?: { shabadId: number; verseId?: number; label: string; kind: HistoryType }[];
    entry?: { shabadId: number; verseId?: number; label: string; kind: HistoryType };
  }) => {
    if (message.action === 'sync' && Array.isArray(message.entries)) {
      const mapped: HistoryEntry[] = message.entries.map((e) => ({
        id: e.shabadId,
        type: e.kind,
        label: e.label,
        addedAt: Date.now(),
      }));
      setHistoryItems(mapped);
      return;
    }
    if (message.action === 'add' && message.entry) {
      const e = message.entry;
      setHistoryItems((prev) => {
        if (prev.some((it) => it.id === e.shabadId && it.type === e.kind)) return prev;
        const next = [
          { id: e.shabadId, type: e.kind, label: e.label, addedAt: Date.now() },
          ...prev,
        ];
        return next.length > MAX_HISTORY ? next.slice(0, MAX_HISTORY) : next;
      });
      return;
    }
    if (message.action === 'remove' && message.entry) {
      const e = message.entry;
      setHistoryItems((prev) =>
        prev.filter((it) => !(it.id === e.shabadId && it.type === e.kind))
      );
      return;
    }
    if (message.action === 'clear') {
      setHistoryItems([]);
    }
  }, []);

  return { historyItems, setHistoryItems, addHistoryEntry, handleIncomingHistory };
};
