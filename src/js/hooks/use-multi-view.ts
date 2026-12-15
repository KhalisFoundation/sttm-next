import { useDispatch, useSelector } from 'react-redux';
import {
  setMultiViewPanel,
  setMultipleShabads,
  removeMultipleShabads,
} from '@/features/actions';
import { isShabadExistMultiview } from '@/util/shabad';
import { showToast } from '@/util';
import { TEXTS } from '@/constants';
import {
  IMultipleShabadsProps,
  IMultipleShabadItem,
} from '@/types/multiple-shabads';

interface MultiViewState {
  multipleShabads: IMultipleShabadsProps[];
  showMultiViewPanel: boolean;
}

export function useMultiView() {
  const dispatch = useDispatch();
  const { multipleShabads, showMultiViewPanel } = useSelector(
    (state: MultiViewState) => ({
      multipleShabads: state.multipleShabads,
      showMultiViewPanel: state.showMultiViewPanel,
    })
  );

  const toggleMultiView = () => {
    dispatch(setMultiViewPanel(!showMultiViewPanel));
  };

  const addShabadToMultiView = (shabad: IMultipleShabadItem) => {
    const { verseId, shabadId, verse, url } = shabad;
    if (!verseId || !shabadId) return;

    if (!isShabadExistMultiview(multipleShabads, verseId)) {
      dispatch(
        setMultipleShabads({ type: 'shabad', id: verseId, shabadId, verseId, verse, url }),
      );
      if (!showMultiViewPanel) {
        dispatch(setMultiViewPanel(true));
      }
      showToast(TEXTS.SHABAD_ADDED_MESSAGE);
    } else {
      showToast(TEXTS.SHABAD_ALREADY_ADDED_MESSAGE);
    }
  };

  const removeShabadFromMultiView = (id: number) => {
    dispatch(removeMultipleShabads({ type: 'shabad', id }));
    showToast(TEXTS.SHABAD_REMOVED_MESSAGE);
  };

  const isShabadInMultiView = (verseId: number) =>
    isShabadExistMultiview(multipleShabads, verseId);

  // Multi View holds shabads only. Banis can't be added any more, but one
  // added earlier can still be removed from the panel.
  const removeBaniFromMultiView = (baaniId: number) => {
    dispatch(removeMultipleShabads({ type: 'bani', id: baaniId }));
    showToast(TEXTS.BANI_REMOVED_FROM_POTHIVIEW_MESSAGE);
  };

  return {
    showMultiViewPanel,
    multipleShabads,
    toggleMultiView,
    addShabadToMultiView,
    removeShabadFromMultiView,
    isShabadInMultiView,
    removeBaniFromMultiView,
  };
}
