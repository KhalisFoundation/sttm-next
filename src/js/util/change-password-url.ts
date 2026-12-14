// The "Change password" button opens the SSO's profile page, which shows a
// "Back to …" button for `redirect_url`. It's the site the reader is on
// (www, next or dev SikhiToTheMax, or a local run), so they come back to it.
export const changePasswordUrl = (base: string | undefined, origin: string | undefined): string => {
  if (!base) return '';
  try {
    const url = new URL(base);
    if (origin) url.searchParams.set('redirect_url', origin);
    return url.toString();
  } catch {
    return '';
  }
};
