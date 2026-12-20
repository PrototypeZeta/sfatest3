'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type FontSize = 'sm' | 'md' | 'lg';
export type LayoutDensity = 'compact' | 'normal' | 'relaxed';

export const FONT_COOKIE = 'zeta_sfa_font';
export const DENSITY_COOKIE = 'zeta_sfa_density';
export const LOCALE_COOKIE = 'zeta_sfa_locale';
export const SIDEBAR_COOKIE = 'zeta_sfa_sidebar';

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

function applyHtmlPrefs(fontSize: FontSize, density: LayoutDensity) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.font = fontSize;
  document.documentElement.dataset.density = density;
}

interface DisplayPrefsContextValue {
  fontSize: FontSize;
  density: LayoutDensity;
  sidebarCollapsed: boolean;
  setFontSize: (size: FontSize) => void;
  setDensity: (density: LayoutDensity) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  resetDisplayPrefs: () => void;
}

const DisplayPrefsContext = createContext<DisplayPrefsContextValue>({
  fontSize: 'md',
  density: 'normal',
  sidebarCollapsed: false,
  setFontSize: () => {},
  setDensity: () => {},
  setSidebarCollapsed: () => {},
  toggleSidebar: () => {},
  resetDisplayPrefs: () => {},
});

export function DisplayPrefsProvider({ children }: { children: React.ReactNode }) {
  const [fontSize, setFontSizeState] = useState<FontSize>('md');
  const [density, setDensityState] = useState<LayoutDensity>('normal');
  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(false);

  useEffect(() => {
    const savedFont = readCookie(FONT_COOKIE);
    const savedDensity = readCookie(DENSITY_COOKIE);
    const savedSidebar = readCookie(SIDEBAR_COOKIE);

    const nextFont: FontSize =
      savedFont === 'sm' || savedFont === 'md' || savedFont === 'lg' ? savedFont : 'md';
    const nextDensity: LayoutDensity =
      savedDensity === 'compact' || savedDensity === 'normal' || savedDensity === 'relaxed'
        ? savedDensity
        : 'normal';

    setFontSizeState(nextFont);
    setDensityState(nextDensity);
    setSidebarCollapsedState(savedSidebar === 'collapsed');
    applyHtmlPrefs(nextFont, nextDensity);
  }, []);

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
    writeCookie(FONT_COOKIE, 'md');
    writeCookie(DENSITY_COOKIE, 'normal');
    applyHtmlPrefs('md', 'normal');
  };

  return (
    <DisplayPrefsContext.Provider
      value={{
        fontSize,
        density,
        sidebarCollapsed,
        setFontSize,
        setDensity,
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
