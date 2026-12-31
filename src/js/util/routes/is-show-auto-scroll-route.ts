import { ROUTES } from '@/routes';

export const isShowAutoScrollRoute = (pathname: string) => {
  return pathname.includes(ROUTES.SHABAD)
    || pathname.includes(ROUTES.MULTI_VIEW)
    || pathname.includes(ROUTES.HUKAMNAMA)
    || pathname.includes(ROUTES.ANG)
    || pathname.includes(ROUTES.AMRIT_KEERTAN)
    || pathname.includes(ROUTES.SUNDAR_GUTKA)
}