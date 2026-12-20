export const OPPORTUNITY_STAGES = [
  { key: 'QUALIFICATION', label: '見極め', probability: 10, color: '#64748b' },
  { key: 'DISCOVERY', label: 'ヒアリング', probability: 30, color: '#0284c7' },
  { key: 'PROPOSAL', label: '提案・評価', probability: 55, color: '#2563eb' },
  { key: 'NEGOTIATION', label: '見積・交渉', probability: 80, color: '#d97706' },
  { key: 'CLOSED_WON', label: '受注', probability: 100, color: '#059669' },
  { key: 'CLOSED_LOST', label: '失注', probability: 0, color: '#dc2626' },
] as const;

export const BUSINESS_CATEGORIES = [
  {
    key: 'PRODUCT_SALES',
    label: '製品販売（製販）',
    shortLabel: '製販',
    color: '#0b5cab',
    badgeClass: 'bg-blue-50 text-[#0b5cab] border border-blue-200',
  },
  {
    key: 'CUSTOM_DEV',
    label: '受託・カスタム開発',
    shortLabel: '受託開発',
    color: '#7c3aed',
    badgeClass: 'bg-violet-50 text-violet-700 border border-violet-200',
  },
  {
    key: 'SERVICE',
    label: 'サービス・導入支援',
    shortLabel: 'サービス',
    color: '#0284c7',
    badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200',
  },
  {
    key: 'MAINTENANCE',
    label: '保守・サポート',
    shortLabel: '保守',
    color: '#0d9488',
    badgeClass: 'bg-teal-50 text-teal-700 border border-teal-200',
  },
  {
    key: 'SUBSCRIPTION',
    label: 'ライセンス・SaaS',
    shortLabel: 'SaaS',
    color: '#d97706',
    badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200',
  },
] as const;

export const DEAL_TYPES = [
  { key: 'SPOT', label: '単発案件', badgeClass: 'bg-slate-100 text-slate-700' },
  { key: 'MASS_PRODUCTION', label: '量産化案件', badgeClass: 'bg-indigo-50 text-indigo-700' },
  { key: 'RECURRING', label: '継続・契約案件', badgeClass: 'bg-teal-50 text-teal-700' },
] as const;

export const SALES_TYPES = [
  {
    key: 'NEW_BUSINESS',
    label: '新規開拓',
    color: '#059669',
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  },
  {
    key: 'EXISTING_EXPANSION',
    label: '既存拡販',
    color: '#4f46e5',
    badgeClass: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  },
  {
    key: 'RENEWAL',
    label: '契約更新',
    color: '#64748b',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
  },
] as const;

export const LEAD_STATUSES = [
  { key: 'NEW', label: '新規' },
  { key: 'CONTACTED', label: 'アプローチ中' },
  { key: 'QUALIFIED', label: '商談化検討' },
  { key: 'CONVERTED', label: '商談化済' },
  { key: 'UNQUALIFIED', label: '見送り' },
] as const;

export const LEAD_SOURCES = [
  { key: 'WEB', label: 'Web問合せ' },
  { key: 'EXHIBITION', label: '展示会' },
  { key: 'REFERRAL', label: '紹介' },
  { key: 'COLD_CALL', label: 'アウトバウンド' },
  { key: 'PARTNER', label: 'パートナー経由' },
] as const;

export const ACTIVITY_TYPES = [
  { key: 'VISIT', label: '訪問商談' },
  { key: 'ONLINE', label: 'Web会議' },
  { key: 'CALL', label: '電話' },
  { key: 'EMAIL', label: 'メール' },
  { key: 'TASK', label: '社内タスク' },
] as const;

export const QUOTE_STATUSES = [
  { key: 'DRAFT', label: '作成中' },
  { key: 'PRESENTED', label: '提出済' },
  { key: 'ACCEPTED', label: '承認・採用' },
  { key: 'REJECTED', label: '見送り' },
] as const;

export function getStageMeta(stage: string) {
  return (
    OPPORTUNITY_STAGES.find((s) => s.key === stage) ?? {
      key: stage,
      label: stage,
      probability: 0,
      color: '#64748b',
    }
  );
}

export function getBusinessCategoryMeta(category?: string | null) {
  return (
    BUSINESS_CATEGORIES.find((c) => c.key === category) ?? BUSINESS_CATEGORIES[0]
  );
}

export function getDealTypeMeta(dealType?: string | null) {
  return (
    DEAL_TYPES.find((d) => d.key === dealType) ?? {
      key: 'SPOT',
      label: '単発案件',
      badgeClass: 'bg-slate-100 text-slate-700',
    }
  );
}

export function getSalesTypeMeta(salesType?: string | null) {
  return (
    SALES_TYPES.find((s) => s.key === salesType) ?? SALES_TYPES[0]
  );
}

export function getLeadStatusLabel(status: string) {
  return LEAD_STATUSES.find((s) => s.key === status)?.label ?? status;
}

export function getLeadSourceLabel(source: string) {
  return LEAD_SOURCES.find((s) => s.key === source)?.label ?? source;
}

export function getActivityTypeLabel(type: string) {
  return ACTIVITY_TYPES.find((t) => t.key === type)?.label ?? type;
}

export const PROJECT_STATUSES = [
  { key: 'PLANNING', label: '企画・構想中', badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200' },
  { key: 'ACTIVE', label: '進行中', badgeClass: 'bg-blue-50 text-[#0b5cab] border border-blue-200' },
  { key: 'ON_HOLD', label: '保留', badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200' },
  { key: 'COMPLETED', label: '完了', badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
] as const;

export const ACCOUNT_CATEGORIES = [
  { key: 'SET_MAKER', label: 'セットメーカー (OEM)', shortLabel: 'セットメーカー', badgeClass: 'bg-blue-50 text-[#0b5cab] border border-blue-200' },
  { key: 'DISTRIBUTOR', label: '代理店・商社', shortLabel: '代理店・商社', badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200' },
  { key: 'REP', label: 'REP（営業代行・代理）', shortLabel: 'REP', badgeClass: 'bg-violet-50 text-violet-700 border border-violet-200' },
  { key: 'EMS', label: 'EMS・受託製造', shortLabel: 'EMS', badgeClass: 'bg-teal-50 text-teal-700 border border-teal-200' },
  { key: 'OTHER', label: 'その他・パートナー', shortLabel: 'その他', badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200' },
] as const;

export const SALES_CHANNELS = [
  { key: 'DIRECT', label: '直接取引（直販）', shortLabel: '直接取引', badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
  { key: 'DISTRIBUTOR', label: '代理店・商社経由', shortLabel: '代理店経由', badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200' },
  { key: 'REP', label: 'REP経由', shortLabel: 'REP経由', badgeClass: 'bg-violet-50 text-violet-700 border border-violet-200' },
  { key: 'HYBRID', label: '直販・代理店併用', shortLabel: '併用', badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200' },
] as const;

export const ACCOUNT_STATUSES = [
  { key: 'ACTIVE', label: '取引中', badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
  { key: 'PROSPECT', label: '開拓・商談中', badgeClass: 'bg-blue-50 text-[#0b5cab] border border-blue-200' },
  { key: 'DORMANT', label: '休眠', badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200' },
  { key: 'INACTIVE', label: '取引終了', badgeClass: 'bg-slate-100 text-slate-500 border border-slate-200' },
] as const;

export function getProjectStatusMeta(status?: string | null) {
  return PROJECT_STATUSES.find((p) => p.key === status) ?? PROJECT_STATUSES[1];
}

export function getAccountCategoryMeta(category?: string | null) {
  return ACCOUNT_CATEGORIES.find((c) => c.key === category) ?? ACCOUNT_CATEGORIES[0];
}

export function getSalesChannelMeta(channel?: string | null) {
  return SALES_CHANNELS.find((c) => c.key === channel) ?? SALES_CHANNELS[0];
}

export function getAccountStatusMeta(status?: string | null) {
  return ACCOUNT_STATUSES.find((s) => s.key === status) ?? ACCOUNT_STATUSES[0];
}

export function getQuoteStatusLabel(status: string) {
  return QUOTE_STATUSES.find((s) => s.key === status)?.label ?? status;
}

export const CURRENCIES = [
  { code: 'JPY', name: '日本円 (JPY)', shortLabel: 'JPY (¥)', symbol: '¥', defaultRateToJpy: 1, isBase: true },
  { code: 'USD', name: '米ドル (USD)', shortLabel: 'USD ($)', symbol: '$', defaultRateToJpy: 150, isBase: false },
  { code: 'EUR', name: 'ユーロ (EUR)', shortLabel: 'EUR (€)', symbol: '€', defaultRateToJpy: 165, isBase: false },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]['code'];

export const DEFAULT_CURRENCY_RATES: Record<string, number> = {
  JPY: 1,
  USD: 150,
  EUR: 165,
};

export function getCurrencyMeta(code?: string | null) {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function convertToJpy(
  amount: number,
  currency?: string | null,
  rateMap: Record<string, number> = DEFAULT_CURRENCY_RATES
) {
  const code = currency || 'JPY';
  if (code === 'JPY') return amount;
  const rate = rateMap[code] ?? DEFAULT_CURRENCY_RATES[code] ?? 1;
  return Math.round(amount * rate);
}

export function formatCurrency(amount: number, currency?: string | null) {
  const code = currency || 'JPY';
  if (code === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  }
  if (code === 'EUR') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  }
  return new Intl.NumberFormat('ja-JP', {
    style: 'currency',
    currency: 'JPY',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(date: string | Date | null | undefined) {
  if (!date) return '—';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
