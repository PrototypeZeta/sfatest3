'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Target,
  CheckCircle2,
  Users,
  ArrowUpRight,
  CalendarClock,
  Coins,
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

interface DashboardData {
  baseCurrency?: string;
  currencyRates?: Array<{
    code: string;
    symbol: string;
    rateToJpy: number;
    isBase: boolean;
  }>;
  kpi: {
    openPipelineAmount: number;
    weightedPipelineAmount: number;
    wonAmount: number;
    openOpportunityCount: number;
    activeLeadCount: number;
    accountsCount: number;
  };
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

export default function DashboardPage() {
  const { t } = useI18n();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/dashboard')
      .then((res) => res.json())
      .then((json) => {
        setData(json);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-white border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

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

  return (
    <div className="space-y-6">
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
            進行中商談 {data.kpi.openOpportunityCount} 件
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
          <p className="mt-1 text-xs text-slate-500">ステージ確度ベースの見込額</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{t('dashboard.kpi.won')}</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-emerald-700">
            {formatCurrency(data.kpi.wonAmount)}
          </div>
          <p className="mt-1 text-xs text-slate-500">クローズ受注済みの合計</p>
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

      {/* Category & New/Existing Breakdown Row */}
      {categorySummary.length > 0 && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <section className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  事業・商材区分別 パイプライン構成（進行中）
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
                <h2 className="text-sm font-semibold text-slate-900">新規 / 既存拡販 / 契約更新</h2>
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
            <h2 className="text-sm font-semibold text-slate-900">ステージ別商談パイプライン</h2>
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
            <h2 className="text-sm font-semibold text-slate-900">担当者別 営業活動・パイプライン状況</h2>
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
            <h2 className="text-sm font-semibold text-slate-900">主要進行中商談（金額上位）</h2>
            <Link href="/opportunities" className="text-xs font-medium text-[#0b5cab] hover:underline">
              商談一覧へ
            </Link>
          </div>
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
