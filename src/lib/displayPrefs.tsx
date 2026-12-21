'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type FontSize = 'sm' | 'md' | 'lg';
export type LayoutDensity = 'compact' | 'normal' | 'relaxed';
export type ThemeMode = 'light' | 'dark' | 'system';

export const FONT_COOKIE = 'zeta_sfa_font';
export const DENSITY_COOKIE = 'zeta_sfa_density';
export const LOCALE_COOKIE = 'zeta_sfa_locale';
export const SIDEBAR_COOKIE = 'zeta_sfa_sidebar';
export const THEME_COOKIE = 'zeta_sfa_theme';

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax`;
}

function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function applyHtmlPrefs(fontSize: FontSize, density: LayoutDensity) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.font = fontSize;
  document.documentElement.dataset.density = density;
}

function applyHtmlTheme(mode: ThemeMode): 'light' | 'dark' {
  const resolved = resolveTheme(mode);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
  }
  return resolved;
}

interface DisplayPrefsContextValue {
  fontSize: FontSize;
  density: LayoutDensity;
  theme: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  setFontSize: (size: FontSize) => void;
  setDensity: (density: LayoutDensity) => void;
  setTheme: (theme: ThemeMode) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  resetDisplayPrefs: () => void;
}

const DisplayPrefsContext = createContext<DisplayPrefsContextValue>({
  fontSize: 'md',
  density: 'normal',
  theme: 'system',
  resolvedTheme: 'light',
  sidebarCollapsed: false,
  setFontSize: () => {},
  setDensity: () => {},
  setTheme: () => {},
  setSidebarCollapsed: () => {},
  toggleSidebar: () => {},
  resetDisplayPrefs: () => {},
});

export function DisplayPrefsProvider({ children }: { children: React.ReactNode }) {
  const [fontSize, setFontSizeState] = useState<FontSize>('md');
  const [density, setDensityState] = useState<LayoutDensity>('normal');
  const [theme, setThemeState] = useState<ThemeMode>('system');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(false);

  useEffect(() => {
    const savedFont = readCookie(FONT_COOKIE);
    const savedDensity = readCookie(DENSITY_COOKIE);
    const savedTheme = readCookie(THEME_COOKIE);
    const savedSidebar = readCookie(SIDEBAR_COOKIE);

    const nextFont: FontSize =
      savedFont === 'sm' || savedFont === 'md' || savedFont === 'lg' ? savedFont : 'md';
    const nextDensity: LayoutDensity =
      savedDensity === 'compact' || savedDensity === 'normal' || savedDensity === 'relaxed'
        ? savedDensity
        : 'normal';
    const nextTheme: ThemeMode =
      savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system'
        ? savedTheme
        : 'system';

    setFontSizeState(nextFont);
    setDensityState(nextDensity);
    setThemeState(nextTheme);
    setSidebarCollapsedState(savedSidebar === 'collapsed');
    applyHtmlPrefs(nextFont, nextDensity);
    setResolvedTheme(applyHtmlTheme(nextTheme));
  }, []);

  // Follow OS color scheme changes in real time when theme === 'system'
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (theme === 'system') {
        setResolvedTheme(applyHtmlTheme('system'));
      }
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, [theme]);

  const setFontSize = (next: FontSize) => {
    setFontSizeState(next);
    writeCookie(FONT_COOKIE, next);
    applyHtmlPrefs(next, density);
  };

  const setDensity = (next: LayoutDensity) => {
    setDensityState(next);
    writeCookie(DENSITY_COOKIE, next);
    applyHtmlPrefs(fontSize, next);
  };

  const setTheme = (next: ThemeMode) => {
    setThemeState(next);
    writeCookie(THEME_COOKIE, next);
    setResolvedTheme(applyHtmlTheme(next));
  };

  const setSidebarCollapsed = (collapsed: boolean) => {
    setSidebarCollapsedState(collapsed);
    writeCookie(SIDEBAR_COOKIE, collapsed ? 'collapsed' : 'expanded');
  };

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  const resetDisplayPrefs = () => {
    setFontSizeState('md');
    setDensityState('normal');
    setThemeState('system');
    writeCookie(FONT_COOKIE, 'md');
    writeCookie(DENSITY_COOKIE, 'normal');
    writeCookie(THEME_COOKIE, 'system');
    applyHtmlPrefs('md', 'normal');
    setResolvedTheme(applyHtmlTheme('system'));
  };

  return (
    <DisplayPrefsContext.Provider
      value={{
        fontSize,
        density,
        theme,
        resolvedTheme,
        sidebarCollapsed,
        setFontSize,
        setDensity,
        setTheme,
        setSidebarCollapsed,
        toggleSidebar,
        resetDisplayPrefs,
      }}
    >
      {children}
    </DisplayPrefsContext.Provider>
  );
}

export function useDisplayPrefs() {
  return useContext(DisplayPrefsContext);
}
