// Shabad/bani viewer routes that get fullscreen treatment + header-search
// filters. Match on the FIRST path segment, not a loose substring, so e.g.
// `/user/favourite-shabads` isn't mistaken for the `/shabad` viewer just
// because it contains "shabad".
export const isShowFullscreenRoute = (pathname: string) => {
  const segment = pathname.split('/')[1] ?? '';
  return (
    segment === 'shabad' ||
    segment === 'multi-view' ||
    segment === 'hukamnama' ||
    segment === 'ang' ||
    (segment === 'sundar-gutka' && pathname !== '/sundar-gutka')
  );
};
