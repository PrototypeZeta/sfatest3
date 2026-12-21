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
} from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import {
  getEndMonth,
  getFiscalSchedulePreview,
  getStartMonthFromEndMonth,
} from '@/lib/fiscal';

interface FiscalConfigData {
  id: string;
  startMonth: number;
  endMonth: number;
  updatedBy: string | null;
  updatedAt: string;
}

const CLOSING_MONTH_OPTIONS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export default function FiscalSettingsPage() {
  const { canDelete } = useAuth(); // ADMIN or MANAGER
  const [config, setConfig] = useState<FiscalConfigData | null>(null);
  const [selectedStartMonth, setSelectedStartMonth] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/settings/fiscal')
      .then((res) => res.json())
      .then((data: FiscalConfigData) => {
        setConfig(data);
        setSelectedStartMonth(data.startMonth || 1);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const preview = useMemo(
    () => getFiscalSchedulePreview(selectedStartMonth),
    [selectedStartMonth]
  );

  const selectedEndMonth = getEndMonth(selectedStartMonth);
  const hasChanges = config !== null && config.startMonth !== selectedStartMonth;

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/settings/fiscal', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startMonth: selectedStartMonth }),
      });
      const data = await res.json();
      if (res.ok) {
        setConfig(data);
        setSelectedStartMonth(data.startMonth);
        setMessage({
          type: 'success',
          text: `決算期設定を「${data.endMonth}月決算（期首 ${data.startMonth}月・今期: ${preview.currentTermLabel}）」に保存しました。ダッシュボードの期別・半期・四半期集計に即時反映されます。`,
        });
      } else {
        setMessage({ type: 'error', text: data.error || '決算期設定の保存に失敗しました' });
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            決算期・集計期間設定
          </h1>
          <p className="text-sm text-slate-500">
            会社の決算月（区切り月）を設定します。期は終了年月ベース（例：2026年12月期・2027年2月期）で表記され、ダッシュボードの期別・半期・四半期集計に反映されます。
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          ダッシュボードへ戻る
        </Link>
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

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Closing Month Selector */}
        <section className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarRange className="h-5 w-5 text-[#0b5cab]" />
              <h2 className="text-base font-semibold text-slate-900">
                決算月（期末月）の選択
              </h2>
            </div>
            {config && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                現在の設定: {config.endMonth}月決算（期首 {config.startMonth}月）
              </span>
            )}
          </div>

          <p className="text-xs text-slate-500">
            決算月を選ぶと、期首月（翌月）および半期・四半期の区切りが自動で設定されます。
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

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="text-xs text-slate-500">
              {config?.updatedBy ? (
                <span>
                  最終更新: {config.updatedBy}（
                  {new Date(config.updatedAt).toLocaleString('ja-JP')}）
                </span>
              ) : (
                <span>初期設定（12月決算・1月始まり）</span>
              )}
            </div>
            {canDelete ? (
              <button
                type="button"
                disabled={saving || !hasChanges}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#084887] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? '保存中...' : '決算期設定を保存'}
              </button>
            ) : (
              <span className="text-xs text-amber-700">
                ※ 変更には管理者（ADMIN）またはマネージャー（MANAGER）権限が必要です
              </span>
            )}
          </div>
        </section>

        {/* Right: Live Preview */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">集計カレンダー プレビュー</h2>
            <p className="text-xs text-slate-500">
              選択中の設定でダッシュボードに表示される今期・半期・四半期の区切り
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

          <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              商談の<strong>完了予定日 / 受注日（closeDate）</strong>を基準に該当する期へ自動振り分けされます。
              日付が未設定の商談は「全期間」またはダッシュボードの未設定件数アラートから確認できます。
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
