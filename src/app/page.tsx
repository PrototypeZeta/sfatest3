'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Target,
  CheckCircle2,
  Users,
  ArrowUpRight,
  CalendarClock,
  Coins,
  CalendarRange,
  BarChart3,
  Table2,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  Minus,
} from 'lucide-react';
import {
  formatCurrency,
  formatDate,
  getActivityTypeLabel,
  getBusinessCategoryMeta,
  getSalesTypeMeta,
  getStageMeta,
} from '@/lib/constants';
import { useI18n } from '@/lib/i18n';
import {
  ChartAmountUnit,
  formatChartAmount,
  formatYmParam,
  getChartAmountUnitMeta,
  getPresetRange,
  GroupByMode,
  normalizeChartAmountUnit,
  RangePreset,
} from '@/lib/fiscal';

interface RangeInfo {
  isAll: boolean;
  from: string | null;
  to: string | null;
  label: string;
  rangeText: string;
  groupBy: GroupByMode;
  groupByLabel: string;
  startMonth: number;
  endMonth: number;
  currentTermLabel: string;
  currentTermFrom: string;
  currentTermTo: string;
}

interface ComparisonSeriesItem {
  key: string;
  label: string;
  fullLabel: string;
  rangeText: string;
  wonAmount: number;
  weightedOpenAmount: number;
  openAmount: number;
  projectedTotal: number;
  wonCount: number;
  openCount: number;
  diffPct: number | null;
  wonDiffPct: number | null;
}

interface DashboardData {
  baseCurrency?: string;
  currencyRates?: Array<{
    code: string;
    symbol: string;
    rateToJpy: number;
    isBase: boolean;
  }>;
  fiscalConfig?: {
    startMonth: number;
    endMonth: number;
    chartAmountUnit: ChartAmountUnit;
  };
  range: RangeInfo;
  kpi: {
    openPipelineAmount: number;
    weightedPipelineAmount: number;
    wonAmount: number;
    wonOpportunityCount?: number;
    openOpportunityCount: number;
    unscheduledOpenCount?: number;
    unscheduledOpenAmount?: number;
    activeLeadCount: number;
    accountsCount: number;
  };
  comparisonSeries?: ComparisonSeriesItem[];
  stageSummary: Array<{
    key: string;
    label: string;
    color: string;
    count: number;
    amount: number;
  }>;
  categorySummary?: Array<{
    key: string;
    label: string;
    shortLabel: string;
    color: string;
    count: number;
    openAmount: number;
    wonAmount: number;
  }>;
  salesTypeSummary?: Array<{
    key: string;
    label: string;
    color: string;
    count: number;
    openAmount: number;
    wonAmount: number;
  }>;
  repSummary: Array<{
    id: string;
    name: string;
    department: string;
    activityCount: number;
    opportunityCount: number;
    openAmount: number;
    wonAmount: number;
  }>;
  recentActivities: Array<{
    id: string;
    type: string;
    subject: string;
    activityDate: string;
    account?: { id: string; name: string } | null;
    opportunity?: { id: string; name: string } | null;
    owner?: { name: string } | null;
  }>;
  topOpportunities: Array<{
    id: string;
    code: string;
    name: string;
    businessCategory?: string;
    salesType?: string;
    stage: string;
    probability: number;
    amount: number;
    currency?: string | null;
    amountJpy?: number;
    closeDate?: string | null;
    account: { id: string; name: string };
    owner?: { name: string } | null;
  }>;
}

const RANGE_PRESETS: Array<{ key: Exclude<RangePreset, 'custom' | 'recent_3_years'>; label: string }> = [
  { key: 'current_term', label: '今期' },
  { key: 'prev_term', label: '前期' },
  { key: 'recent_3_terms', label: '直近3期' },
  { key: 'current_year', label: '今年(暦年)' },
  { key: 'all', label: '全期間' },
];

const GROUP_BY_OPTIONS: Array<{ key: GroupByMode; label: string }> = [
  { key: 'month', label: '月別' },
  { key: 'quarter', label: '四半期別' },
  { key: 'half', label: '半期別' },
  { key: 'fiscal_year', label: '期別' },
  { key: 'calendar_year', label: '年別' },
];

type ComparisonView = 'chart' | 'table' | 'both';

function calcNiceAxisMax(rawMax: number): number {
  if (rawMax <= 0) return 1_000_000;
  const exp = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const norm = rawMax / exp;
  // 4等分しても切りの良い目盛りになる候補
  const steps = [1, 1.2, 1.6, 2, 2.4, 2.8, 3.2, 4, 4.8, 6, 8, 10];
  const chosen = steps.find((s) => s >= norm) ?? 10;
  return chosen * exp;
}

export default function DashboardPage() {
  const { t } = useI18n();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [queryState, setQueryState] = useState<{
    preset: RangePreset;
    isAll: boolean;
    from: string | null;
    to: string | null;
    groupBy: GroupByMode;
  }>({
    preset: 'current_term',
    isAll: false,
    from: null,
    to: null,
    groupBy: 'month',
  });

  const [comparisonView, setComparisonView] = useState<ComparisonView>('chart');

  const loadDashboard = useCallback(
    async (
      q: { isAll: boolean; from: string | null; to: string | null; groupBy: GroupByMode },
      isInitial: boolean
    ) => {
      if (isInitial) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      try {
        const sp = new URLSearchParams();
        sp.set('groupBy', q.groupBy);
        if (q.isAll) {
          sp.set('all', '1');
        } else {
          if (q.from) sp.set('from', q.from);
          if (q.to) sp.set('to', q.to);
        }
        const res = await fetch(`/api/dashboard?${sp.toString()}`);
        if (res.ok) {
          const json: DashboardData = await res.json();
          setData(json);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    loadDashboard(queryState, data === null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryState]);

  const startMonth = data?.range.startMonth ?? 1;

  const handlePresetClick = (preset: Exclude<RangePreset, 'custom'>) => {
    if (preset === 'all') {
      setQueryState((prev) => ({
        ...prev,
        preset: 'all',
        isAll: true,
        from: null,
        to: null,
      }));
      return;
    }
    const resolved = getPresetRange(preset, startMonth);
    setQueryState((prev) => ({
      ...prev,
      preset,
      isAll: false,
      from: resolved.startYm ? formatYmParam(resolved.startYm) : null,
      to: resolved.endYm ? formatYmParam(resolved.endYm) : null,
    }));
  };

  const handleFromChange = (val: string) => {
    if (!val) return;
    const currentTo = queryState.to || data?.range.to || val;
    setQueryState((prev) => ({
      ...prev,
      preset: 'custom',
      isAll: false,
      from: val,
      to: currentTo < val ? val : currentTo,
    }));
  };

  const handleToChange = (val: string) => {
    if (!val) return;
    const currentFrom = queryState.from || data?.range.from || val;
    setQueryState((prev) => ({
      ...prev,
      preset: 'custom',
      isAll: false,
      from: currentFrom > val ? val : currentFrom,
      to: val,
    }));
  };

  const handleGroupByChange = (nextGroupBy: GroupByMode) => {
    setQueryState((prev) => {
      // 手動カスタムや全期間でなければ、期別・年別比較を選んだ際に1期/1年分しか無ければ自動で3期/3年に広げる
      const isSingleYearPreset =
        prev.preset === 'current_term' ||
        prev.preset === 'prev_term' ||
        prev.preset === 'current_year';

      if (nextGroupBy === 'fiscal_year' && isSingleYearPreset) {
        const r = getPresetRange('recent_3_terms', startMonth);
        return {
          preset: 'recent_3_terms',
          isAll: false,
          from: r.startYm ? formatYmParam(r.startYm) : null,
          to: r.endYm ? formatYmParam(r.endYm) : null,
          groupBy: nextGroupBy,
        };
      }
      if (nextGroupBy === 'calendar_year' && isSingleYearPreset) {
        const r = getPresetRange('recent_3_years', startMonth);
        return {
          preset: 'recent_3_years',
          isAll: false,
          from: r.startYm ? formatYmParam(r.startYm) : null,
          to: r.endYm ? formatYmParam(r.endYm) : null,
          groupBy: nextGroupBy,
        };
      }
      return {
        ...prev,
        groupBy: nextGroupBy,
      };
    });
  };

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
        <div className="h-24 animate-pulse rounded-xl bg-white border border-slate-200" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-white border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  const range = data.range;
  const effectiveFrom = queryState.from || range.from || range.currentTermFrom;
  const effectiveTo = queryState.to || range.to || range.currentTermTo;

  const comparisonSeries = data.comparisonSeries || [];
  const rawMaxSeries = Math.max(...comparisonSeries.map((m) => m.projectedTotal), 0);
  const axisMax = calcNiceAxisMax(rawMaxSeries);
  const yAxisTicks = [axisMax, axisMax * 0.75, axisMax * 0.5, axisMax * 0.25, 0];
  const chartUnit = normalizeChartAmountUnit(data.fiscalConfig?.chartAmountUnit);
  const chartUnitMeta = getChartAmountUnitMeta(chartUnit);
  const projectedTotal = data.kpi.wonAmount + data.kpi.weightedPipelineAmount;

  const maxStageAmount = Math.max(...data.stageSummary.map((s) => s.amount), 1);
  const categorySummary = data.categorySummary || [];
  const salesTypeSummary = data.salesTypeSummary || [];
  const totalOpenForCat = Math.max(
    categorySummary.reduce((sum, c) => sum + c.openAmount, 0),
    1
  );
  const totalOpenForSales = Math.max(
    salesTypeSummary.reduce((sum, s) => sum + s.openAmount, 0),
    1
  );
  const fxRates = (data.currencyRates || []).filter((r) => !r.isBase);
  const unscheduledCount = data.kpi.unscheduledOpenCount || 0;
  const unscheduledAmount = data.kpi.unscheduledOpenAmount || 0;

  return (
    <div className={`space-y-6 transition-opacity ${refreshing ? 'opacity-75' : 'opacity-100'}`}>
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{t('dashboard.title')}</h1>
          <p className="text-sm text-slate-500">{t('dashboard.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {fxRates.length > 0 && (
            <Link
              href="/settings/currencies"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-xs hover:border-[#0b5cab]/40 hover:text-[#0b5cab]"
              title="社内換算レートを確認・変更"
            >
              <Coins className="h-3.5 w-3.5 text-[#0b5cab]" />
              <span>円換算集計:</span>
              <span className="font-mono font-semibold text-slate-800">
                {fxRates.map((r) => `${r.code}=¥${r.rateToJpy}`).join(' / ')}
              </span>
            </Link>
          )}
          <Link
            href="/opportunities"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-3.5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#084887]"
          >
            {t('dashboard.viewPipeline')}
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Two-Axis Time Controls: (1) Display Range From-To & (2) Comparison Unit */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        {/* Row 1: Display Range (From ~ To + Quick Presets) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
              <CalendarRange className="h-3.5 w-3.5 text-[#0b5cab]" />
              表示範囲
            </span>

            {/* Presets */}
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              {RANGE_PRESETS.map((p) => {
                const active =
                  (p.key === 'all' && range.isAll) ||
                  (!range.isAll && queryState.preset === p.key);
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => handlePresetClick(p.key)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#0b5cab] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Custom From ~ To Month Pickers */}
            <div className="flex items-center gap-1.5">
              <input
                type="month"
                aria-label="開始年月"
                value={range.isAll ? '' : effectiveFrom}
                onChange={(e) => handleFromChange(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-mono text-slate-800 focus:border-[#0b5cab] focus:outline-none"
              />
              <span className="text-xs text-slate-400">〜</span>
              <input
                type="month"
                aria-label="終了年月"
                value={range.isAll ? '' : effectiveTo}
                onChange={(e) => handleToChange(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-mono text-slate-800 focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
          </div>

          <Link
            href="/settings/fiscal"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0b5cab] hover:underline whitespace-nowrap"
          >
            {range.endMonth}月決算・単位:{chartUnitMeta.shortLabel}（各種基準設定）
          </Link>
        </div>

        {/* Row 2: Comparison Unit + Active Range Info */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
              <BarChart3 className="h-3.5 w-3.5 text-[#0b5cab]" />
              比較単位
            </span>
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              {GROUP_BY_OPTIONS.map((opt) => {
                const active = range.groupBy === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handleGroupByChange(opt.key)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#0b5cab] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span>
              対象: <strong className="text-slate-800">{range.label}</strong>
              <span className="ml-1.5 font-mono text-slate-500">({range.rangeText})</span>
            </span>
            {!range.isAll && unscheduledCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                <AlertCircle className="h-3 w-3 shrink-0" />
                期日未設定の進行中: {unscheduledCount}件（{formatCurrency(unscheduledAmount)}）
              </span>
            )}
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {t('dashboard.kpi.openPipeline')}
            </span>
            <TrendingUp className="h-4 w-4 text-[#0b5cab]" />
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {formatCurrency(data.kpi.openPipelineAmount)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {range.label} 進行中商談 {data.kpi.openOpportunityCount} 件
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {t('dashboard.kpi.weighted')}
            </span>
            <Target className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {formatCurrency(data.kpi.weightedPipelineAmount)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {range.label} ステージ確度ベースの見込額
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{t('dashboard.kpi.won')}</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-emerald-700">
            {formatCurrency(data.kpi.wonAmount)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {range.label} クローズ受注済み（{data.kpi.wonOpportunityCount ?? 0} 件）
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {t('dashboard.kpi.leadsAccounts')}
            </span>
            <Users className="h-4 w-4 text-slate-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {data.kpi.activeLeadCount}{' '}
            <span className="text-base font-normal text-slate-400">
              / {data.kpi.accountsCount}社
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">商談化待ちリードと登録取引先</p>
        </div>
      </div>

      {/* Period Comparison Section (Chart + Comparison Table) */}
      {comparisonSeries.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#0b5cab]" />
                <h2 className="text-sm font-semibold text-slate-900">
                  {range.groupByLabel}：受注確定・着地見込推移（{range.label}）
                </h2>
                <Link
                  href="/settings/fiscal"
                  title="各種基準設定でグラフ金額表示単位を変更"
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:text-[#0b5cab]"
                >
                  {chartUnitMeta.unitHeader}
                </Link>
              </div>
              <p className="text-xs text-slate-400">
                完了予定日 / 受注日ベースの円換算集計・前期間比較
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Legend */}
              <div className="flex items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                  <span className="text-slate-600">受注確定</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#0b5cab]" />
                  <span className="text-slate-600">加重見込</span>
                </div>
                <div className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-800">
                  合計: {formatCurrency(projectedTotal)}
                </div>
              </div>

              {/* View Mode Switcher: Chart / Table / Both */}
              <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setComparisonView('chart')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                    comparisonView === 'chart'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  グラフ
                </button>
                <button
                  type="button"
                  onClick={() => setComparisonView('table')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                    comparisonView === 'table'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  比較表
                </button>
                <button
                  type="button"
                  onClick={() => setComparisonView('both')}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    comparisonView === 'both'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  両方
                </button>
              </div>
            </div>
          </div>

          {/* Stacked Bar Chart */}
          {(comparisonView === 'chart' || comparisonView === 'both') && (
            <div className="pt-2">
              <div className="flex items-stretch gap-2">
                {/* Y-Axis Labels */}
                <div
                  className={`flex shrink-0 flex-col justify-between pb-7 pt-5 text-right text-[10px] font-mono text-slate-400 select-none ${
                    chartUnit === 'YEN' ? 'w-24' : 'w-16 sm:w-20'
                  }`}
                >
                  {yAxisTicks.map((tick, i) => (
                    <span key={i} className="leading-none">
                      {formatChartAmount(tick, chartUnit, { isAxis: true })}
                    </span>
                  ))}
                </div>

                {/* Scrollable Plot Area */}
                <div className="flex-1 overflow-x-auto pb-1">
                  <div
                    className="relative pt-5"
                    style={{
                      minWidth:
                        comparisonSeries.length > 8
                          ? `${comparisonSeries.length * 60}px`
                          : undefined,
                    }}
                  >
                    {/* Plot Canvas with Horizontal Gridlines + Bars */}
                    <div className="relative h-48 border-b border-slate-300">
                      {/* Horizontal Dashed Gridlines (100%, 75%, 50%, 25%) */}
                      {[0, 25, 50, 75].map((topPct) => (
                        <div
                          key={topPct}
                          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-200"
                          style={{ top: `${topPct}%` }}
                        />
                      ))}

                      {/* Bar Columns */}
                      <div
                        className="relative z-10 grid h-full items-end gap-1.5 px-1"
                        style={{
                          gridTemplateColumns: `repeat(${comparisonSeries.length}, minmax(${
                            comparisonSeries.length <= 6 ? '76px' : '48px'
                          }, 1fr))`,
                        }}
                      >
                        {comparisonSeries.map((m, idx) => {
                          const total = m.projectedTotal;
                          const wonPct = total > 0 ? (m.wonAmount / axisMax) * 100 : 0;
                          const openPct = total > 0 ? (m.weightedOpenAmount / axisMax) * 100 : 0;
                          const wonBar = m.wonAmount > 0 ? Math.max(wonPct, 2.5) : 0;
                          const openBar = m.weightedOpenAmount > 0 ? Math.max(openPct, 2.5) : 0;
                          const isNearRight = idx >= comparisonSeries.length - 2;
                          const isNearLeft = idx === 0;

                          return (
                            <div
                              key={m.key}
                              className="group relative flex h-full flex-col items-center justify-end rounded-t-md transition-colors hover:bg-slate-100/60"
                            >
                              {/* Hover Tooltip */}
                              <div
                                className={`pointer-events-none absolute top-0 z-30 hidden -translate-y-2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] text-white shadow-lg ring-1 ring-slate-700 group-hover:block ${
                                  isNearRight
                                    ? 'right-0'
                                    : isNearLeft
                                    ? 'left-0'
                                    : 'left-1/2 -translate-x-1/2'
                                }`}
                              >
                                <div className="font-semibold">{m.fullLabel}</div>
                                <div className="text-[10px] text-slate-400">{m.rangeText}</div>
                                <div className="mt-1 text-emerald-300">
                                  受注確定: {formatCurrency(m.wonAmount)} ({m.wonCount}件)
                                </div>
                                <div className="text-sky-300">
                                  加重見込: {formatCurrency(m.weightedOpenAmount)} ({m.openCount}件)
                                </div>
                                <div className="font-semibold text-white">
                                  着地見込計: {formatCurrency(m.projectedTotal)}
                                  {m.diffPct !== null && (
                                    <span
                                      className={`ml-1.5 ${
                                        m.diffPct >= 0 ? 'text-emerald-300' : 'text-rose-300'
                                      }`}
                                    >
                                      ({m.diffPct >= 0 ? '+' : ''}
                                      {m.diffPct}%)
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Clean Stacked Bar (no gray background track) */}
                              {total > 0 && (
                                <div
                                  className="relative flex w-full max-w-[36px] flex-col justify-end rounded-t-sm shadow-xs"
                                  style={{
                                    height: `${Math.min(wonBar + openBar, 100)}%`,
                                  }}
                                >
                                  <div className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 text-[10px] font-semibold text-slate-600 whitespace-nowrap">
                                    {formatChartAmount(total, chartUnit)}
                                  </div>
                                  <div className="flex h-full w-full flex-col justify-end overflow-hidden rounded-t-sm">
                                    {openBar > 0 && (
                                      <div
                                        className="w-full bg-[#0b5cab] transition-all duration-500"
                                        style={{
                                          height: `${(openBar / (wonBar + openBar)) * 100}%`,
                                        }}
                                      />
                                    )}
                                    {wonBar > 0 && (
                                      <div
                                        className="w-full bg-emerald-500 transition-all duration-500"
                                        style={{
                                          height: `${(wonBar / (wonBar + openBar)) * 100}%`,
                                        }}
                                      />
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* X-Axis Labels */}
                    <div
                      className="mt-1.5 grid gap-1.5 px-1"
                      style={{
                        gridTemplateColumns: `repeat(${comparisonSeries.length}, minmax(${
                          comparisonSeries.length <= 6 ? '76px' : '48px'
                        }, 1fr))`,
                      }}
                    >
                      {comparisonSeries.map((m) => (
                        <div
                          key={m.key}
                          className="text-center text-[11px] font-medium text-slate-600 leading-tight"
                        >
                          {m.label}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Comparison Table */}
          {(comparisonView === 'table' || comparisonView === 'both') && (
            <div className="overflow-x-auto border-t border-slate-100 pt-3">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="pb-2 font-medium">区分</th>
                    <th className="pb-2 font-medium hidden sm:table-cell">対象期間</th>
                    <th className="pb-2 font-medium text-right">受注確定</th>
                    <th className="pb-2 font-medium text-right">加重見込</th>
                    <th className="pb-2 font-medium text-right">着地見込合計</th>
                    <th className="pb-2 font-medium text-right">前期間比</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comparisonSeries.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="py-2 pr-2 font-semibold text-slate-900 whitespace-nowrap">
                        {row.fullLabel}
                      </td>
                      <td className="py-2 pr-2 font-mono text-xs text-slate-500 hidden sm:table-cell whitespace-nowrap">
                        {row.rangeText}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <span className="font-semibold text-emerald-700">
                          {formatCurrency(row.wonAmount)}
                        </span>
                        <span className="ml-1 text-[11px] text-slate-400">({row.wonCount}件)</span>
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <span className="font-medium text-slate-800">
                          {formatCurrency(row.weightedOpenAmount)}
                        </span>
                        <span className="ml-1 text-[11px] text-slate-400">({row.openCount}件)</span>
                      </td>
                      <td className="py-2 text-right font-bold text-slate-900 whitespace-nowrap">
                        {formatCurrency(row.projectedTotal)}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        {row.diffPct === null ? (
                          <span className="inline-flex items-center gap-0.5 text-xs text-slate-400">
                            <Minus className="h-3 w-3" />
                          </span>
                        ) : row.diffPct >= 0 ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                            <ArrowUp className="h-3 w-3" />+{row.diffPct}%
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                            <ArrowDown className="h-3 w-3" />
                            {row.diffPct}%
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50/60 font-bold text-slate-900">
                    <td className="py-2.5 pr-2">合計（{comparisonSeries.length}区分）</td>
                    <td className="py-2.5 pr-2 hidden sm:table-cell text-xs font-normal text-slate-500">
                      {range.rangeText}
                    </td>
                    <td className="py-2.5 text-right text-emerald-700">
                      {formatCurrency(data.kpi.wonAmount)}
                    </td>
                    <td className="py-2.5 text-right">
                      {formatCurrency(data.kpi.weightedPipelineAmount)}
                    </td>
                    <td className="py-2.5 text-right">{formatCurrency(projectedTotal)}</td>
                    <td className="py-2.5 text-right text-xs font-normal text-slate-400">-</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Category & New/Existing Breakdown Row */}
      {categorySummary.length > 0 && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <section className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  事業・商材区分別 パイプライン構成（{range.label}）
                </h2>
                <p className="text-xs text-slate-400">製販・受託開発・サービス・保守・SaaS別の内訳</p>
              </div>
              <Link href="/opportunities" className="text-xs font-medium text-[#0b5cab] hover:underline">
                絞り込む
              </Link>
            </div>
            <div className="space-y-3">
              {categorySummary.map((cat) => {
                const share = Math.round((cat.openAmount / totalOpenForCat) * 100);
                const widthPct = cat.openAmount > 0 ? Math.max(share, 4) : 0;
                return (
                  <div key={cat.key}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {cat.label}{' '}
                        <span className="ml-1 text-slate-400">
                          ({cat.count}件{cat.openAmount > 0 ? ` / ${share}%` : ''})
                        </span>
                      </span>
                      <span className="font-semibold text-slate-900">
                        {formatCurrency(cat.openAmount)}
                        {cat.wonAmount > 0 && (
                          <span className="ml-2 text-[11px] font-medium text-emerald-600">
                            受注 {formatCurrency(cat.wonAmount)}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${widthPct}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  新規 / 既存拡販 / 契約更新（{range.label}）
                </h2>
                <p className="text-xs text-slate-400">営業区分ごとの進行中・受注バランス</p>
              </div>
              <Link href="/insights" className="text-xs font-medium text-[#0b5cab] hover:underline">
                AI拡販分析へ
              </Link>
            </div>
            <div className="space-y-3.5">
              {salesTypeSummary.map((st) => {
                const share = Math.round((st.openAmount / totalOpenForSales) * 100);
                const widthPct = st.openAmount > 0 ? Math.max(share, 4) : 0;
                return (
                  <div key={st.key} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {st.label}{' '}
                        <span className="font-normal text-slate-400">({st.count}件)</span>
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatCurrency(st.openAmount)}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${widthPct}%`, backgroundColor: st.color }}
                      />
                    </div>
                    {st.wonAmount > 0 && (
                      <div className="mt-1.5 text-right text-[11px] font-medium text-emerald-700">
                        受注済: {formatCurrency(st.wonAmount)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Middle Grid: Stage Breakdown & Rep Activity */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Stage Breakdown */}
        <section className="xl:col-span-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              ステージ別商談パイプライン（{range.label}）
            </h2>
            <Link href="/opportunities" className="text-xs font-medium text-[#0b5cab] hover:underline">
              すべて見る
            </Link>
          </div>
          <div className="space-y-3.5">
            {data.stageSummary.map((st) => {
              const pct = Math.max((st.amount / maxStageAmount) * 100, st.count > 0 ? 4 : 0);
              return (
                <div key={st.key}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {st.label}{' '}
                      <span className="ml-1 text-slate-400">({st.count}件)</span>
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(st.amount)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: st.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Sales Rep Performance */}
        <section className="xl:col-span-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              担当者別 営業活動・パイプライン状況（{range.label}）
            </h2>
            <Link href="/activities" className="text-xs font-medium text-[#0b5cab] hover:underline">
              活動履歴へ
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="pb-2.5 font-medium">担当者</th>
                  <th className="pb-2.5 font-medium text-right">活動件数</th>
                  <th className="pb-2.5 font-medium text-right">進行中商談額</th>
                  <th className="pb-2.5 font-medium text-right">受注額</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.repSummary.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5">
                      <div className="font-medium text-slate-900">{rep.name}</div>
                      <div className="text-xs text-slate-400">{rep.department}</div>
                    </td>
                    <td className="py-2.5 text-right font-medium text-slate-700">
                      {rep.activityCount}件
                    </td>
                    <td className="py-2.5 text-right font-medium text-slate-900">
                      {formatCurrency(rep.openAmount)}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-emerald-700">
                      {formatCurrency(rep.wonAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Bottom Grid: Top Deals & Recent Activities */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Top Open Opportunities */}
        <section className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              主要進行中商談（金額上位・{range.label}）
            </h2>
            <Link href="/opportunities" className="text-xs font-medium text-[#0b5cab] hover:underline">
              商談一覧へ
            </Link>
          </div>
          {data.topOpportunities.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
              {range.label} に着地予定の進行中商談はありません
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="pb-2.5 font-medium">商談名 / 取引先</th>
                    <th className="pb-2.5 font-medium">ステージ</th>
                    <th className="pb-2.5 font-medium text-right">見込金額</th>
                    <th className="pb-2.5 font-medium text-right">完了予定</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.topOpportunities.map((opp) => {
                    const st = getStageMeta(opp.stage);
                    const cat = getBusinessCategoryMeta(opp.businessCategory);
                    const sales = getSalesTypeMeta(opp.salesType);
                    return (
                      <tr key={opp.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              href={`/opportunities/${opp.id}`}
                              className="font-medium text-slate-900 hover:text-[#0b5cab]"
                            >
                              {opp.name}
                            </Link>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span>{opp.account.name}</span>
                            <span className={`rounded px-1.5 py-0.2 text-[10px] font-semibold ${cat.badgeClass}`}>
                              {cat.shortLabel}
                            </span>
                            <span className={`rounded px-1.5 py-0.2 text-[10px] font-medium ${sales.badgeClass}`}>
                              {sales.label}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5">
                          <span
                            className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                            style={{ backgroundColor: st.color }}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                          <div>{formatCurrency(opp.amount, opp.currency)}</div>
                          {opp.currency && opp.currency !== 'JPY' && opp.amountJpy !== undefined && (
                            <div className="text-[11px] font-normal text-slate-400">
                              約 {formatCurrency(opp.amountJpy, 'JPY')}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 text-right text-xs text-slate-500">
                          {formatDate(opp.closeDate)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Activities Timeline */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">最近の営業活動</h2>
            <Link href="/activities" className="text-xs font-medium text-[#0b5cab] hover:underline">
              履歴を追加
            </Link>
          </div>
          <div className="space-y-4">
            {data.recentActivities.map((act) => (
              <div key={act.id} className="flex gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                  <CalendarClock className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {getActivityTypeLabel(act.type)}
                    </span>
                    <span className="text-xs text-slate-400">{formatDate(act.activityDate)}</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900 truncate">{act.subject}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {act.account?.name ?? '取引先未設定'}
                    {act.owner ? ` ・ ${act.owner.name}` : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
