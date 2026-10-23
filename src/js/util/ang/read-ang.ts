import {
  LOCAL_STORAGE_KEY_FOR_PREVIOUSLY_READ_ANG,
} from '../../constants';
import { readLocalStorage } from '../localstorage';

export const readAng = (): number =>
  parseInt(
    readLocalStorage(LOCAL_STORAGE_KEY_FOR_PREVIOUSLY_READ_ANG) ?? '',
    10
  );
