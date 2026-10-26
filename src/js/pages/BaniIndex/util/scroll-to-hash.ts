import { safeDecodeURIComponent } from '@/util/url/safe-decode';

// Scrolls to the element whose id the hash names. The hash is reader input:
// a quote in it used to make an invalid selector and throw.
export const scrollToHash = (hash: string) => {
  const id = hash.replace(/^#/, '');
  if (!id) return;
  const $item = document.getElementById(id) ?? document.getElementById(safeDecodeURIComponent(id));
  if ($item) {
    const offsetTop = $item.getBoundingClientRect().top;
    requestAnimationFrame(() => window.scrollTo(0, offsetTop));
  }
};
