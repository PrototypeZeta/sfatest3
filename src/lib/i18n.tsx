'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { LOCALE_COOKIE, readCookie, writeCookie } from './displayPrefs';

export type Locale = 'ja' | 'en';

const DICTIONARY: Record<Locale, Record<string, string>> = {
  ja: {
    'nav.dashboard': 'ダッシュボード',
    'nav.leads': 'リード',
    'nav.accounts': '取引先',
    'nav.contacts': '取引先責任者',
    'nav.opportunities': '商談',
    'nav.activities': '活動履歴',
    'nav.quotes': '見積り',
    'nav.products': '製品マスタ',
    'nav.import': 'データ取込 (Excel/CSV)',
    'nav.insights': 'AI 拡販・収益分析',
    'nav.users': 'ユーザー・権限管理',
    'nav.currencies': '為替レート設定',
    'nav.fiscal': '各種基準設定',
    'nav.samples': 'サンプルドキュメント',
    'search.placeholder': '取引先・商談・担当者・リードを横断検索...',
    'search.empty': '一致するレコードが見つかりません',
    'auth.login': 'ログイン',
    'auth.logout': 'ログアウト',
    'auth.demoHint': 'デモアカウント（ワンクリック入力）',
    'common.create': '新規登録',
    'common.edit': '編集',
    'common.delete': '削除',
    'common.save': '保存する',
    'common.cancel': 'キャンセル',
    'common.exportCsv': 'CSV出力',
    'common.loading': '読み込み中...',
    'dashboard.title': '営業ダッシュボード',
    'dashboard.subtitle': 'パイプライン状況・ステージ別推移・担当者別パフォーマンスをリアルタイムに集計',
    'dashboard.viewPipeline': '商談パイプラインを見る',
    'dashboard.kpi.openPipeline': '進行中パイプライン総額',
    'dashboard.kpi.weighted': '加重予測金額（確度考慮）',
    'dashboard.kpi.won': '受注確定金額',
    'dashboard.kpi.leadsAccounts': 'アクティブリード / 取引先',
    'role.ADMIN': '管理者 (ADMIN)',
    'role.MANAGER': 'マネージャー (MANAGER)',
    'role.SALES': '営業担当 (SALES)',
    'settings.title': '表示・言語設定',
    'settings.savedHint': 'Cookieに自動保存',
    'settings.language': '言語',
    'settings.fontSize': 'フォントサイズ',
    'settings.font.sm': '小',
    'settings.font.md': '中（標準）',
    'settings.font.lg': '大',
    'settings.margin': 'レイアウト余白',
    'settings.margin.compact': '狭め',
    'settings.margin.normal': '標準',
    'settings.margin.relaxed': '広め',
    'settings.theme': '外観テーマ',
    'settings.theme.light': 'ライト',
    'settings.theme.dark': 'ダーク',
    'settings.theme.system': 'OSに従う',
    'settings.reset': '表示設定を標準に戻す',
  },
  en: {
    'nav.dashboard': 'Dashboard',
    'nav.leads': 'Leads',
    'nav.accounts': 'Accounts',
    'nav.contacts': 'Contacts',
    'nav.opportunities': 'Opportunities',
    'nav.activities': 'Activities',
    'nav.quotes': 'Quotes',
    'nav.products': 'Products',
    'nav.import': 'Import (Excel/CSV)',
    'nav.insights': 'AI Sales Insights',
    'nav.users': 'Users & Roles',
    'nav.currencies': 'Currency Rates',
    'nav.fiscal': 'App Standards',
    'nav.samples': 'Sample Docs',
    'search.placeholder': 'Search accounts, opportunities, contacts, leads...',
    'search.empty': 'No matching records found',
    'auth.login': 'Sign In',
    'auth.logout': 'Sign Out',
    'auth.demoHint': 'Demo Accounts (One-click fill)',
    'common.create': 'New',
    'common.edit': 'Edit',
    'common.delete': 'Delete',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.exportCsv': 'Export CSV',
    'common.loading': 'Loading...',
    'dashboard.title': 'Sales Dashboard',
    'dashboard.subtitle': 'Real-time pipeline metrics, stage distribution, and rep performance',
    'dashboard.viewPipeline': 'Open Pipeline',
    'dashboard.kpi.openPipeline': 'Open Pipeline Total',
    'dashboard.kpi.weighted': 'Weighted Forecast',
    'dashboard.kpi.won': 'Closed Won Revenue',
    'dashboard.kpi.leadsAccounts': 'Active Leads / Accounts',
    'role.ADMIN': 'Admin',
    'role.MANAGER': 'Manager',
    'role.SALES': 'Sales Rep',
    'settings.title': 'Display & Language',
    'settings.savedHint': 'Saved in cookie',
    'settings.language': 'Language',
    'settings.fontSize': 'Font Size',
    'settings.font.sm': 'Small',
    'settings.font.md': 'Medium',
    'settings.font.lg': 'Large',
    'settings.margin': 'Layout Spacing',
    'settings.margin.compact': 'Compact',
    'settings.margin.normal': 'Normal',
    'settings.margin.relaxed': 'Spacious',
    'settings.theme': 'Appearance',
    'settings.theme.light': 'Light',
    'settings.theme.dark': 'Dark',
    'settings.theme.system': 'System',
    'settings.reset': 'Reset Display Defaults',
  },
};

interface I18nContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: (key: string, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'ja',
  setLocale: () => {},
  t: (k, fb) => fb ?? k,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('ja');

  useEffect(() => {
    const cookieVal = readCookie(LOCALE_COOKIE);
    if (cookieVal === 'ja' || cookieVal === 'en') {
      setLocaleState(cookieVal);
      document.documentElement.lang = cookieVal;
      return;
    }
    // Migrate legacy localStorage preference into cookie if present
    const legacy = localStorage.getItem('zeta_sfa_locale');
    if (legacy === 'ja' || legacy === 'en') {
      setLocaleState(legacy);
      writeCookie(LOCALE_COOKIE, legacy);
      document.documentElement.lang = legacy;
    }
  }, []);

  const setLocale = (loc: Locale) => {
    setLocaleState(loc);
    writeCookie(LOCALE_COOKIE, loc);
    document.documentElement.lang = loc;
  };

  const t = (key: string, fallback?: string) => {
    return DICTIONARY[locale][key] ?? DICTIONARY.ja[key] ?? fallback ?? key;
  };

  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>{children}</I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
