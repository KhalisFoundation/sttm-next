// decodeURIComponent throws on a malformed escape ("100%", a share link cut
// off in the middle of a Gurmukhi character). A query string is reader input,
// so fall back to the raw text instead of taking the page down.
export const safeDecodeURIComponent = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};
