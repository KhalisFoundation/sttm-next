import React from 'react';
import { Skeleton } from '@sikhi-ui/core';

interface ControllerListSkeletonProps {
  /** Number of placeholder rows. */
  count?: number;
  /** Height of each placeholder row, in px. */
  rowHeight?: number;
}

// Placeholder rows for the controller's bani / ceremony lists, shown while the
// list loads. Shaped like `.bani-list__item` rows so it swaps in seamlessly.
const ControllerListSkeleton: React.FC<ControllerListSkeletonProps> = ({
  count = 6,
  rowHeight = 36,
}) => (
  <ul className="bani-list__items" aria-busy="true" aria-label="Loading list">
    {Array.from({ length: count }, (_, index) => (
      <li key={index} className="bani-list__item bani-list__item--skeleton">
        <Skeleton height={rowHeight} />
      </li>
    ))}
  </ul>
);

export default ControllerListSkeleton;
