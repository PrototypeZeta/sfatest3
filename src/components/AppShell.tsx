'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  UserPlus,
  Building2,
  Users,
  Briefcase,
  CalendarClock,
  FileText,
  Package,
  Upload,
  Shield,
  Search,
  Menu,
  X,
  TrendingUp,
  LogOut,
  Globe,
  Sparkles,
  FolderDown,
  Settings,
  Type,
  SlidersHorizontal,
  RotateCcw,
  Coins,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Monitor,
  CalendarRange,
} from 'lucide-react';
import { useAuth } from './AuthContext';
import { useI18n } from '@/lib/i18n';
import { useDisplayPrefs, FontSize, LayoutDensity, ThemeMode } from '@/lib/displayPrefs';

interface SearchResult {
  accounts: Array<{ id: string; code: string; name: string; industry?: string }>;
  opportunities: Array<{
    id: string;
    code: string;
    name: string;
    account?: { name: string };
  }>;
  contacts: Array<{
    id: string;
    lastName: string;
    firstName: string;
    account?: { id: string; name: string };
  }>;
  leads: Array<{ id: string; company: string; lastName: string; firstName: string }>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, canDelete, canManageUsers, logout } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const {
    fontSize,
    density,
    theme,
    sidebarCollapsed,
    setFontSize,
    setDensity,
    setTheme,
    toggleSidebar,
    resetDisplayPrefs,
  } = useDisplayPrefs();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data);
          setSearchOpen(true);
        }
      } catch {
        // ignore transient errors
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  // Render bare page on /login
  if (pathname === '/login') {
    return <>{children}</>;
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9] text-sm text-slate-500">
        {t('common.loading')}
      </div>
    );
  }

  const navItems = [
    { href: '/', label: t('nav.dashboard'), icon: LayoutDashboard },
    ...(canDelete ? [{ href: '/insights', label: t('nav.insights'), icon: Sparkles }] : []),
    { href: '/leads', label: t('nav.leads'), icon: UserPlus },
    { href: '/accounts', label: t('nav.accounts'), icon: Building2 },
    { href: '/contacts', label: t('nav.contacts'), icon: Users },
    { href: '/opportunities', label: t('nav.opportunities'), icon: Briefcase },
    { href: '/activities', label: t('nav.activities'), icon: CalendarClock },
    { href: '/quotes', label: t('nav.quotes'), icon: FileText },
    { href: '/products', label: t('nav.products'), icon: Package },
    { href: '/import', label: t('nav.import'), icon: Upload },
    { href: '/settings/currencies', label: t('nav.currencies'), icon: Coins },
    { href: '/settings/fiscal', label: t('nav.fiscal'), icon: CalendarRange },
    ...(canManageUsers
      ? [{ href: '/settings/users', label: t('nav.users'), icon: Shield }]
      : []),
  ];

  const totalHits = results
    ? results.accounts.length +
      results.opportunities.length +
      results.contacts.length +
      results.leads.length
    : 0;

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen flex bg-[#f4f6f9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-slate-900 text-slate-200 border-r border-slate-800 transition-all duration-200 z-40 ${
          sidebarCollapsed ? 'lg:w-[64px]' : 'lg:w-[240px]'
        }`}
      >
        <div
          className={`flex h-14 items-center border-b border-slate-800 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0b5cab] text-white">
                <TrendingUp className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold tracking-tight text-white truncate">
                  Zeta SFA
                </div>
                <div className="text-[11px] text-slate-400 truncate">Sales & CRM Cloud</div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={toggleSidebar}
            title={sidebarCollapsed ? 'メニューを開く' : 'メニューを畳む'}
            aria-label={sidebarCollapsed ? 'メニューを開く' : 'メニューを畳む'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav
          className={`flex-1 py-4 space-y-1 ${
            sidebarCollapsed ? 'overflow-visible px-2' : 'overflow-y-auto px-3'
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={sidebarCollapsed ? item.label : undefined}
                className={`group relative flex items-center rounded-lg text-sm font-medium transition-colors ${
                  sidebarCollapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3 py-2'
                } ${
                  active
                    ? 'bg-[#0b5cab] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                {sidebarCollapsed && (
                  <span className="pointer-events-none absolute left-full ml-2.5 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-lg ring-1 ring-slate-700 transition-opacity group-hover:opacity-100 z-50">
                    {item.label}
                  </span>
                )}
              </Link>
            );
          })}

          {/* Test / Demo Utility Section */}
          <div className="pt-3 mt-3 border-t border-slate-800">
            {!sidebarCollapsed && (
              <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                テスト用ツール
              </div>
            )}
            <Link
              href="/samples"
              title={sidebarCollapsed ? t('nav.samples') : undefined}
              className={`group relative flex items-center rounded-lg text-sm font-medium transition-colors ${
                sidebarCollapsed
                  ? 'justify-center px-0 py-2.5'
                  : 'justify-between gap-2 px-3 py-2'
              } ${
                isActive('/samples')
                  ? 'bg-[#0b5cab] text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className={`flex items-center min-w-0 ${sidebarCollapsed ? '' : 'gap-3'}`}>
                <FolderDown className="h-4 w-4 shrink-0 text-amber-400" />
                {!sidebarCollapsed && <span className="truncate">{t('nav.samples')}</span>}
              </span>
              {!sidebarCollapsed && (
                <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                  TEST
                </span>
              )}
              {sidebarCollapsed && (
                <span className="pointer-events-none absolute left-full ml-2.5 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-lg ring-1 ring-slate-700 transition-opacity group-hover:opacity-100 z-50">
                  {t('nav.samples')} (TEST)
                </span>
              )}
            </Link>
          </div>
        </nav>

        <div className={`border-t border-slate-800 ${sidebarCollapsed ? 'p-2 space-y-2' : 'p-4 space-y-3'}`}>
          <div
            className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-3'}`}
            title={sidebarCollapsed ? `${user.name} (${user.role})` : undefined}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-white">
              {user.name.slice(0, 2)}
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-white">{user.name}</p>
                <p className="truncate text-[11px] text-slate-400">
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                    {user.role}
                  </span>
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={logout}
            title={sidebarCollapsed ? t('auth.logout') : undefined}
            aria-label={t('auth.logout')}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span>{t('auth.logout')}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex w-64 flex-col bg-slate-900 text-slate-200">
            <div className="flex h-14 items-center justify-between px-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0b5cab] text-white">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <span className="text-sm font-semibold text-white">Zeta SFA</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                      active
                        ? 'bg-[#0b5cab] text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              <div className="pt-3 mt-3 border-t border-slate-800">
                <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  テスト用ツール
                </div>
                <Link
                  href="/samples"
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive('/samples')
                      ? 'bg-[#0b5cab] text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <FolderDown className="h-4 w-4 shrink-0 text-amber-400" />
                    <span className="truncate">{t('nav.samples')}</span>
                  </span>
                  <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                    TEST
                  </span>
                </Link>
              </div>
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`flex flex-1 flex-col min-w-0 transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-[64px]' : 'lg:pl-[240px]'
        }`}
      >
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="メニューを開く"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative flex-1" ref={searchRef}>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => query.trim() && setSearchOpen(true)}
                placeholder={t('search.placeholder')}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0b5cab] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0b5cab]/15"
              />

              {searchOpen && results && (
                <div className="absolute left-0 right-0 top-full mt-1.5 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg p-2 z-50">
                  {totalHits === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-slate-500">
                      {t('search.empty')}
                    </div>
                  ) : (
                    <div className="space-y-2 text-sm">
                      {results.accounts.length > 0 && (
                        <div>
                          <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            {t('nav.accounts')}
                          </div>
                          {results.accounts.map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                setQuery('');
                                router.push(`/accounts/${a.id}`);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100"
                            >
                              <span className="font-medium text-slate-800">{a.name}</span>
                              <span className="text-xs text-slate-400">{a.code}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {results.opportunities.length > 0 && (
                        <div>
                          <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            {t('nav.opportunities')}
                          </div>
                          {results.opportunities.map((o) => (
                            <button
                              key={o.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                setQuery('');
                                router.push(`/opportunities/${o.id}`);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100"
                            >
                              <span className="truncate font-medium text-slate-800">{o.name}</span>
                              <span className="ml-2 shrink-0 text-xs text-slate-400">{o.code}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {results.leads.length > 0 && (
                        <div>
                          <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            {t('nav.leads')}
                          </div>
                          {results.leads.map((l) => (
                            <button
                              key={l.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                setQuery('');
                                router.push('/leads');
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100"
                            >
                              <span className="font-medium text-slate-800">{l.company}</span>
                              <span className="text-xs text-slate-400">
                                {l.lastName} {l.firstName}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right-side Gear Icon & Display/Language Settings Popover */}
          <div className="relative flex items-center" ref={settingsRef}>
            <button
              type="button"
              onClick={() => setSettingsOpen((prev) => !prev)}
              aria-label={t('settings.title')}
              aria-expanded={settingsOpen}
              title={t('settings.title')}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                settingsOpen
                  ? 'border-[#0b5cab] bg-sky-50 text-[#0b5cab]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Settings
                className={`h-4 w-4 transition-transform duration-200 ${
                  settingsOpen ? 'rotate-45' : ''
                }`}
              />
            </button>

            {settingsOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-xl z-50 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Settings className="h-3.5 w-3.5 text-[#0b5cab]" />
                    {t('settings.title')}
                  </div>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                    {t('settings.savedHint')}
                  </span>
                </div>

                {/* Language */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                    <Globe className="h-3.5 w-3.5 text-slate-400" />
                    {t('settings.language')}
                  </div>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-xs">
                    {(
                      [
                        { key: 'ja', label: '日本語 (JA)' },
                        { key: 'en', label: 'English (EN)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setLocale(opt.key)}
                        className={`rounded-md py-1.5 font-medium transition-colors ${
                          locale === opt.key
                            ? 'bg-white text-[#0b5cab] shadow-xs font-semibold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Size */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                    <Type className="h-3.5 w-3.5 text-slate-400" />
                    {t('settings.fontSize')}
                  </div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-xs">
                    {(
                      [
                        { key: 'sm', label: t('settings.font.sm') },
                        { key: 'md', label: t('settings.font.md') },
                        { key: 'lg', label: t('settings.font.lg') },
                      ] as Array<{ key: FontSize; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setFontSize(opt.key)}
                        className={`rounded-md py-1.5 font-medium transition-colors ${
                          fontSize === opt.key
                            ? 'bg-white text-[#0b5cab] shadow-xs font-semibold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Theme (Light / Dark / OS) */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                    <Sun className="h-3.5 w-3.5 text-slate-400" />
                    {t('settings.theme')}
                  </div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-xs">
                    {(
                      [
                        { key: 'light', label: t('settings.theme.light'), Icon: Sun },
                        { key: 'dark', label: t('settings.theme.dark'), Icon: Moon },
                        { key: 'system', label: t('settings.theme.system'), Icon: Monitor },
                      ] as Array<{
                        key: ThemeMode;
                        label: string;
                        Icon: React.ComponentType<{ className?: string }>;
                      }>
                    ).map(({ key, label, Icon }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setTheme(key)}
                        className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 font-medium transition-colors ${
                          theme === key
                            ? 'bg-white text-[#0b5cab] shadow-xs font-semibold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="h-3 w-3 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Layout Margin / Density */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
                    {t('settings.margin')}
                  </div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-xs">
                    {(
                      [
                        { key: 'compact', label: t('settings.margin.compact') },
                        { key: 'normal', label: t('settings.margin.normal') },
                        { key: 'relaxed', label: t('settings.margin.relaxed') },
                      ] as Array<{ key: LayoutDensity; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setDensity(opt.key)}
                        className={`rounded-md py-1.5 font-medium transition-colors ${
                          density === opt.key
                            ? 'bg-white text-[#0b5cab] shadow-xs font-semibold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Reset button */}
                <div className="border-t border-slate-100 pt-2.5">
                  <button
                    type="button"
                    disabled={fontSize === 'md' && density === 'normal'}
                    onClick={resetDisplayPrefs}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:hover:bg-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t('settings.reset')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 min-w-0">{children}</main>
      </div>
    </div>
  );
}
