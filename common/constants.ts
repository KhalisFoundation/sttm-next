export const DARK_MODE_COOKIE = 'darkmode';
export const DARK_MODE_CLASS_NAME = 'dark-mode';
export const LANGUAGE_COOKIE = 'lang';
export const DEFAULT_LANGUAGE = 'en';

export const ONLINE_COLOR = '#01669b';
export const OFFLINE_COLOR = '#333333';

// Runs in <head> before React hydrates so the first paint uses the same page
// background that ThemeProvider will apply after it reads localStorage.
// When the browser blocks storage (private mode, cleared or disallowed site
// data) merely touching window.localStorage throws, and libraries that read
// it unguarded (the theme provider, analytics, redux-persist) took the page
// down. Give the page an in-memory stand-in for this visit instead. Runs
// before any other script.
export const STORAGE_FALLBACK_SCRIPT = `(function () {
  function memoryStorage() {
    var data = {};
    return {
      get length() { return Object.keys(data).length; },
      key: function (i) { var k = Object.keys(data)[i]; return k === undefined ? null : k; },
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
      setItem: function (k, v) { data[String(k)] = String(v); },
      removeItem: function (k) { delete data[k]; },
      clear: function () { data = {}; }
    };
  }
  ['localStorage', 'sessionStorage'].forEach(function (name) {
    var usable = false;
    try { usable = !!window[name]; } catch (error) { usable = false; }
    if (usable) return;
    try {
      Object.defineProperty(window, name, { configurable: true, value: memoryStorage() });
    } catch (error) {
      // Can't replace it: the guarded helpers still fall back to defaults.
    }
  });
})();`;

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

export const BASIC_META_DESCRIPTION = `Search Sri Guru Granth Sahib Jee, Sri Dasam Granth Sahib, Bhai Gurdas Vaar, Bhai Nandlal Vaar, Bhai Gurdas Singh Vaar, Tankhanaama, Zafarnaama, Amrit Kirtan.`;
