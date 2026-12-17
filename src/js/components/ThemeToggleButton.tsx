import React from 'react';
import { Icon, PrimaryButton, useTheme } from '@khalisfoundation/sikhi-ui';
import { clickEvent, ACTIONS } from '@/util/analytics';

/**
 * Switches to the next theme in the design system (light, dark, v2,
 * saffron, …) rather than a hardcoded two-way light/dark toggle.
 */
export const ThemeToggleButton: React.FC = () => {
  const { resolvedThemeKey, setTheme, themes } = useTheme();
  const isDarkMode = resolvedThemeKey.includes('dark');
  const themeKeys = themes.map((t) => t.key);
  const currentThemeIndex = themeKeys.indexOf(resolvedThemeKey);
  const nextThemeKey = themeKeys[(currentThemeIndex + 1) % themeKeys.length] ?? themeKeys[0];
  const nextTheme = themes.find((t) => t.key === nextThemeKey);

  return (
    <PrimaryButton
      variant="link"
      shape="circle"
      mode="icon"
      size="sm"
      className="header-darkmode-btn"
      aria-label={nextTheme ? `Switch to ${nextTheme.name}` : 'Switch theme'}
      onClick={() => {
        clickEvent({ action: ACTIONS.TOP_NAV_CLICKED, label: 'dark_mode_toggle' });
        setTheme(nextThemeKey);
      }}
    >
      <Icon name={isDarkMode ? 'sun' : 'moon'} className="sui-icon--sm" />
    </PrimaryButton>
  );
};
