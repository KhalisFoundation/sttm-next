import React, { useState } from 'react';
import { useSundarGutka } from '@/pages/SundarGutka/use-sundar-gutka';
import { sanitizeBaani } from '@/pages/SundarGutka/utils';
import { clickEvent, ACTIONS } from '@/util/analytics';
import GurmukhiSearchInput from './gurmukhi-search-input';
import ControllerListSkeleton from './ControllerListSkeleton';

interface BaniListProps {
  socket: { emit: (event: string, payload: unknown) => void } | null;
  controllerPin: number;
  onBaniSelect?: (baniId: number) => void;
  query?: string;
  hideSearch?: boolean;
}

export const BaniList: React.FC<BaniListProps> = ({
  socket,
  controllerPin,
  onBaniSelect,
  query: queryProp,
  hideSearch = false,
}) => {
  const { baanies, isLoading } = useSundarGutka();
  const [internalQuery, setInternalQuery] = useState('');
  const query = queryProp ?? internalQuery;
  const setQuery = setInternalQuery;

  const handleBaniClick = (baniId: number) => {
    clickEvent({ action: ACTIONS.CONTROLLER_BANI_SELECTED, label: String(baniId) });
    socket?.emit('data', {
      host: 'sttm-web',
      type: 'bani',
      baniId,
      pin: controllerPin,
    });
    onBaniSelect?.(baniId);
  };

  const filtered = query
    ? baanies?.filter((b) =>
      sanitizeBaani(b.transliteration).toLowerCase().includes(query.toLowerCase())
    )
    : baanies;

  return (
    <div className="bani-list">
      {!hideSearch && (
        <GurmukhiSearchInput
          className="bani-list__input-wrap"
          inputClassName="bani-list__search-input"
          placeholder="Search banis..."
          hideActions
          shape="circle"
          value={query}
          onChange={setQuery}
        />
      )}

      {isLoading ? (
        <ControllerListSkeleton count={8} />
      ) : (
        <ul className="bani-list__items">
          {filtered?.map((bani) => (
            <li
              key={`bani${bani.ID}`}
              className="bani-list__item"
              data-bani-id={bani.ID}
              onClick={() => handleBaniClick(bani.ID)}
            >
              {/* The row's text as a button, so it can be reached from the
                  keyboard; its click reaches the row's handler. */}
              <button type="button" className="bani-list__row-button">
                {bani.gurmukhiUni}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
