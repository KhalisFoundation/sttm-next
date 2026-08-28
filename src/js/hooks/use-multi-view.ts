import { useDispatch, useSelector } from 'react-redux';
import {
  setMultiViewPanel,
  setMultipleShabads,
  removeMultipleShabads,
} from '@/features/actions';
import {
  isShabadExistMultiview,
  isBaniExistMultiview,
} from '@/util/shabad';
import { showToast } from '@/util';
import { trackEvent, ACTIONS } from '@/util/analytics';
import { TEXTS } from '@/constants';
import {
  IMultipleShabadsProps,
  IMultipleShabadItem,
  IMultipleBaniItem,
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
      trackEvent(ACTIONS.MULTIVIEW_ITEM_ADDED, { item_type: 'shabad', item_id: verseId });
      showToast(TEXTS.SHABAD_ADDED_MESSAGE);
    } else {
      showToast(TEXTS.SHABAD_ALREADY_ADDED_MESSAGE);
    }
  };

  const removeShabadFromMultiView = (id: number) => {
    dispatch(removeMultipleShabads({ type: 'shabad', id }));
    trackEvent(ACTIONS.MULTIVIEW_ITEM_REMOVED, { item_type: 'shabad', item_id: id });
    showToast(TEXTS.SHABAD_REMOVED_MESSAGE);
  };

  const isShabadInMultiView = (verseId: number) =>
    isShabadExistMultiview(multipleShabads, verseId);

  const addBaniToMultiView = (bani: Omit<IMultipleBaniItem, 'type' | 'id'>) => {
    const { baaniId, title, url } = bani;
    if (!baaniId) return;

    if (!isBaniExistMultiview(multipleShabads, baaniId)) {
      dispatch(
        setMultipleShabads({ type: 'bani', id: baaniId, baaniId, title, url }),
      );
      if (!showMultiViewPanel) {
        dispatch(setMultiViewPanel(true));
      }
      trackEvent(ACTIONS.MULTIVIEW_ITEM_ADDED, { item_type: 'bani', item_id: baaniId });
      showToast(TEXTS.BANI_ADDED_TO_POTHIVIEW_MESSAGE);
    } else {
      showToast(TEXTS.BANI_ALREADY_IN_POTHIVIEW_MESSAGE);
    }
  };

  const removeBaniFromMultiView = (baaniId: number) => {
    dispatch(removeMultipleShabads({ type: 'bani', id: baaniId }));
    trackEvent(ACTIONS.MULTIVIEW_ITEM_REMOVED, { item_type: 'bani', item_id: baaniId });
    showToast(TEXTS.BANI_REMOVED_FROM_POTHIVIEW_MESSAGE);
  };

  const isBaniInMultiView = (baaniId: number) =>
    isBaniExistMultiview(multipleShabads, baaniId);

  return {
    showMultiViewPanel,
    multipleShabads,
    toggleMultiView,
    addShabadToMultiView,
    removeShabadFromMultiView,
    isShabadInMultiView,
    addBaniToMultiView,
    removeBaniFromMultiView,
    isBaniInMultiView,
  };
}
