'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarRange,
  Save,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Info,
  BarChart3,
  Coins,
  Activity,
} from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import {
  CHART_AMOUNT_UNITS,
  ChartAmountUnit,
  formatChartAmount,
  getChartAmountUnitMeta,
  getEndMonth,
  getFiscalSchedulePreview,
  getStartMonthFromEndMonth,
  normalizeChartAmountUnit,
} from '@/lib/fiscal';

interface FiscalConfigData {
  id: string;
  startMonth: number;
  endMonth: number;
  chartAmountUnit: ChartAmountUnit;
  gaMeasurementId: string | null;
  effectiveGaMeasurementId: string | null;
  envGaMeasurementId: string | null;
  updatedBy: string | null;
  updatedAt: string;
}

const CLOSING_MONTH_OPTIONS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const SAMPLE_AMOUNTS = [125_000_000, 80_980_000, 35_130_000];

export default function AppStandardsSettingsPage() {
  const { canDelete } = useAuth(); // ADMIN or MANAGER
  const [config, setConfig] = useState<FiscalConfigData | null>(null);
  const [selectedStartMonth, setSelectedStartMonth] = useState<number>(1);
  const [selectedUnit, setSelectedUnit] = useState<ChartAmountUnit>('THOUSAND');
  const [gaInput, setGaInput] = useState<string>('');
  const [gaTouched, setGaTouched] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/settings/fiscal')
      .then((res) => res.json())
      .then((data: FiscalConfigData) => {
        setConfig(data);
        setSelectedStartMonth(data.startMonth || 1);
        setSelectedUnit(normalizeChartAmountUnit(data.chartAmountUnit));
        setGaInput(data.effectiveGaMeasurementId ?? '');
        setGaTouched(false);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const preview = useMemo(
    () => getFiscalSchedulePreview(selectedStartMonth),
    [selectedStartMonth]
  );

  const selectedEndMonth = getEndMonth(selectedStartMonth);
  const unitMeta = getChartAmountUnitMeta(selectedUnit);

  const currentEffectiveGa = config?.effectiveGaMeasurementId ?? '';
  const normalizedGaInput = gaInput.trim().toUpperCase();
  const gaChanged = gaTouched && normalizedGaInput !== currentEffectiveGa;

  const hasChanges =
    config !== null &&
    (config.startMonth !== selectedStartMonth ||
      config.chartAmountUnit !== selectedUnit ||
      gaChanged);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const payload: Record<string, unknown> = {
        startMonth: selectedStartMonth,
        chartAmountUnit: selectedUnit,
      };
      if (gaTouched) {
        payload.gaMeasurementId = normalizedGaInput; // "" = 明示OFF, "G-..." / "GTM-..." = 有効
      }

      const res = await fetch('/api/settings/fiscal', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setConfig(data);
        setSelectedStartMonth(data.startMonth);
        setSelectedUnit(normalizeChartAmountUnit(data.chartAmountUnit));
        setGaInput(data.effectiveGaMeasurementId ?? '');
        setGaTouched(false);
        const savedUnitMeta = getChartAmountUnitMeta(data.chartAmountUnit);
        const gaStatusText = data.effectiveGaMeasurementId
          ? `GA計測: ${data.effectiveGaMeasurementId}`
          : 'GA計測: OFF';
        setMessage({
          type: 'success',
          text: `各種基準設定を保存しました（${data.endMonth}月決算・今期: ${preview.currentTermLabel} ／ グラフ単位: ${savedUnitMeta.label} ／ ${gaStatusText}）。`,
        });
      } else {
        setMessage({ type: 'error', text: data.error || '基準設定の保存に失敗しました' });
      }
    } catch {
      setMessage({ type: 'error', text: '通信エラーにより保存できませんでした' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  const effectiveId = config?.effectiveGaMeasurementId ?? null;
  const trackingType = effectiveId?.startsWith('GTM-')
    ? 'Google タグ マネージャー (GTM)'
    : effectiveId?.startsWith('G-')
    ? 'Google アナリティクス 4 (GA4)'
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">各種基準設定</h1>
          <p className="text-sm text-slate-500">
            決算期（区切り月）・グラフ金額の表示単位・Google アナリティクス計測IDなど、アプリ全体の基準を設定します。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/settings/currencies"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-[#0b5cab]/40 hover:text-[#0b5cab]"
          >
            <Coins className="h-3.5 w-3.5 text-[#0b5cab]" />
            為替レート設定へ
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            ダッシュボードへ戻る
          </Link>
        </div>
      </div>

      {message && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            message.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Section 1: Fiscal Closing Period */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Closing Month Selector */}
        <section className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarRange className="h-5 w-5 text-[#0b5cab]" />
              <h2 className="text-base font-semibold text-slate-900">
                1. 決算期（決算月）の設定
              </h2>
            </div>
            {config && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                現在: {config.endMonth}月決算（期首 {config.startMonth}月）
              </span>
            )}
          </div>

          <p className="text-xs text-slate-500">
            決算月を選ぶと、期は終了年月ベース（例：2026年12月期・2027年2月期）で表記され、半期・四半期の区切りも自動計算されます。
          </p>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {CLOSING_MONTH_OPTIONS.map((endMonth) => {
              const sm = getStartMonthFromEndMonth(endMonth);
              const active = selectedEndMonth === endMonth;
              const isCommon = endMonth === 12 || endMonth === 3 || endMonth === 2;
              return (
                <button
                  key={endMonth}
                  type="button"
                  disabled={!canDelete}
                  onClick={() => setSelectedStartMonth(sm)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                    active
                      ? 'border-[#0b5cab] bg-sky-50/70 ring-1 ring-[#0b5cab]'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  } disabled:cursor-not-allowed disabled:opacity-70`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`text-sm font-bold ${
                        active ? 'text-[#0b5cab]' : 'text-slate-900'
                      }`}
                    >
                      {endMonth}月決算
                    </span>
                    {isCommon && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                        {endMonth === 12 ? '標準' : '定番'}
                      </span>
                    )}
                  </div>
                  <span className="mt-1 text-xs text-slate-500">
                    期首 {sm}月 〜 期末 {endMonth}月
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Fiscal Schedule Live Preview */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">集計カレンダー プレビュー</h2>
            <p className="text-xs text-slate-500">
              選択中の設定でダッシュボードに表示される今期・半期・四半期
            </p>
          </div>

          <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4">
            <div className="text-xs font-medium text-[#0b5cab]">現在の対象期（今期）</div>
            <div className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {preview.currentTermLabel}
            </div>
            <div className="mt-1 text-xs font-mono text-slate-600">
              {preview.currentRangeText}
            </div>
          </div>

          {/* Halves */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-600">半期（上期・下期）</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {preview.halves.map((h) => (
                <div
                  key={h.index}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                    <span>{h.label}</span>
                    <span className="text-[#0b5cab]">{h.monthsLabel}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono text-slate-500">{h.rangeText}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Quarters */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-600">四半期（Q1〜Q4）</div>
            <div className="grid grid-cols-2 gap-2">
              {preview.quarters.map((q) => (
                <div
                  key={q.index}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                    <span>{q.label}</span>
                    <span className="text-[#0b5cab]">{q.monthsLabel}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono text-slate-500">{q.rangeText}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Section 2: Chart Amount Unit */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[#0b5cab]" />
              <h2 className="text-base font-semibold text-slate-900">
                2. グラフ金額表示単位の設定
              </h2>
            </div>
            {config && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                現在: {getChartAmountUnitMeta(config.chartAmountUnit).label}
              </span>
            )}
          </div>

          <p className="text-xs text-slate-500">
            ダッシュボードの棒グラフ（Y軸目盛り・棒上ラベル）に表示する金額単位を選択します。KPIカード・比較表・ツールチップは引き続き正確な円金額で表示されます。
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {CHART_AMOUNT_UNITS.map((item) => {
              const active = selectedUnit === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={!canDelete}
                  onClick={() => setSelectedUnit(item.key)}
                  className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                    active
                      ? 'border-[#0b5cab] bg-sky-50/70 ring-1 ring-[#0b5cab]'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  } disabled:cursor-not-allowed disabled:opacity-70`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`text-sm font-bold ${
                        active ? 'text-[#0b5cab]' : 'text-slate-900'
                      }`}
                    >
                      {item.label}
                    </span>
                    {item.badge && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{item.description}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Chart Unit Live Preview */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">グラフ表記プレビュー</h2>
              <p className="text-xs text-slate-500">選択中の単位での表示イメージ</p>
            </div>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
              {unitMeta.unitHeader}
            </span>
          </div>

          <div className="space-y-2">
            {SAMPLE_AMOUNTS.map((amt) => (
              <div
                key={amt}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
              >
                <span className="font-mono text-slate-500">
                  ¥{amt.toLocaleString('ja-JP')}
                </span>
                <span className="text-slate-400">→</span>
                <span className="font-mono text-sm font-bold text-[#0b5cab]">
                  {formatChartAmount(amt, selectedUnit)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              グラフのヘッダーに「<strong>{unitMeta.unitHeader}</strong>」と明記され、棒にカーソルを合わせると正確な円金額も確認できます。
            </div>
          </div>
        </section>
      </div>

      {/* Section 3: Google Analytics / GTM */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-[#0b5cab]" />
            <h2 className="text-base font-semibold text-slate-900">
              3. アクセス解析（Google アナリティクス / GTM）
            </h2>
          </div>
          {effectiveId ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              計測中: {effectiveId}
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
              計測停止中
            </span>
          )}
        </div>

        <p className="text-xs text-slate-500">
          GA4 測定ID（<code>G-...</code>）または Google タグ マネージャー ID（<code>GTM-...</code>）を設定すると、全画面のアクセスとページ遷移を自動計測します。空欄にして保存すると計測を停止できます。
        </p>

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[260px] flex-1 max-w-md">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              測定ID / コンテナID
            </label>
            <input
              type="text"
              disabled={!canDelete}
              value={gaInput}
              onChange={(e) => {
                setGaInput(e.target.value);
                setGaTouched(true);
              }}
              placeholder="例: G-B823Q2P86T または GTM-XXXXXXXX"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#0b5cab] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          {canDelete && (
            <div className="flex flex-wrap items-center gap-2">
              {gaInput.trim() !== '' && (
                <button
                  type="button"
                  onClick={() => {
                    setGaInput('');
                    setGaTouched(true);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  計測をOFFにする
                </button>
              )}
              {config?.envGaMeasurementId &&
                normalizedGaInput !== config.envGaMeasurementId && (
                  <button
                    type="button"
                    onClick={() => {
                      setGaInput(config.envGaMeasurementId || '');
                      setGaTouched(true);
                    }}
                    className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-[#0b5cab] hover:bg-sky-100"
                  >
                    既定値（{config.envGaMeasurementId}）をセット
                  </button>
                )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          {trackingType && (
            <span>
              種別: <strong className="text-slate-700">{trackingType}</strong>
            </span>
          )}
          {config?.envGaMeasurementId && (
            <span>
              環境変数の既定値:{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700">
                {config.envGaMeasurementId}
              </code>
            </span>
          )}
          <span>※ 変更の反映にはブラウザのリロードが必要です</span>
        </div>
      </section>

      {/* Save Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
        <div className="text-xs text-slate-500">
          {config?.updatedBy ? (
            <span>
              最終更新: {config.updatedBy}（
              {new Date(config.updatedAt).toLocaleString('ja-JP')}）
            </span>
          ) : (
            <span>初期設定（12月決算・グラフ単位：千円）</span>
          )}
        </div>
        {canDelete ? (
          <button
            type="button"
            disabled={saving || !hasChanges}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#084887] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? '保存中...' : '基準設定を保存'}
          </button>
        ) : (
          <span className="text-xs text-amber-700">
            ※ 変更には管理者（ADMIN）またはマネージャー（MANAGER）権限が必要です
          </span>
        )}
      </div>
    </div>
  );
}
