export const isShowSettingsRoute = (pathname: string) => {
  return /shabad/.test(pathname)
    || /multi-view/.test(pathname)
    || /hukamnama/.test(pathname)
    || /ang/.test(pathname)
    || /sundar-gutka\/(.*)/.test(pathname)
}