export const ONLINE_COLOR = '#01669b';
export const OFFLINE_COLOR = '#333333';

// Runs in <head> before React hydrates so the first paint uses the same page
// background that ThemeProvider will apply after it reads localStorage.
export const INITIAL_THEME_SCRIPT = `(function () {
  var storedTheme = 'system';

  try {
    storedTheme = localStorage.getItem('sikhi-ui-theme') || 'system';
  } catch (error) {
    // localStorage can be unavailable in privacy-restricted contexts.
  }

  var prefersDark = false;

  try {
    prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch (error) {
    // Fall back to the light theme when matchMedia is unavailable.
  }

  var isKnownTheme = storedTheme === 'system' ||
    storedTheme === 'khalis-blue-light' ||
    storedTheme === 'khalis-blue-dark';
  var isDark = storedTheme === 'khalis-blue-dark' ||
    ((storedTheme === 'system' || !isKnownTheme) && prefersDark);

  document.documentElement.style.setProperty(
    '--sui-semantic-background-page',
    isDark ? '#040A13' : '#ffffff'
  );
})();`;
