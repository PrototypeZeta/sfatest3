'use client';

import React, { useEffect, useState } from 'react';
import { Coins, RefreshCw, Save, CheckCircle2, AlertCircle, Calculator } from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { useCurrency } from '@/components/CurrencyContext';
import { formatCurrency } from '@/lib/constants';

export default function CurrencySettingsPage() {
  const { canDelete } = useAuth(); // ADMIN or MANAGER
  const { rates, refreshRates } = useCurrency();

  const [draftRates, setDraftRates] = useState<Record<string, string>>({
    USD: '150',
    EUR: '165',
  });
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [fetchedInfo, setFetchedInfo] = useState<{
    USD: number;
    EUR: number;
    source: string;
    asOf?: string;
  } | null>(null);

  // Quick converter simulator state
  const [simAmount, setSimAmount] = useState('100000');
  const [simCurrency, setSimCurrency] = useState<'USD' | 'EUR'>('USD');

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const r of rates) {
      if (!r.isBase) {
        next[r.code] = String(r.rateToJpy);
      }
    }
    if (Object.keys(next).length > 0) {
      setDraftRates((prev) => ({ ...prev, ...next }));
    }
  }, [rates]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const payload = Object.entries(draftRates).map(([code, val]) => ({
        code,
        rateToJpy: Number(val),
      }));
      const res = await fetch('/api/currencies', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rates: payload }),
      });
      if (res.ok) {
        await refreshRates();
        setMessage({
          type: 'success',
          text: '社内換算レートを保存しました。ダッシュボードや商談・見積の円換算集計に即時反映されます。',
        });
      } else {
        const err = await res.json().catch(() => ({}));
        setMessage({ type: 'error', text: err.error || '為替レートの保存に失敗しました' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleFetchLatest = async (applyDirectly: boolean) => {
    setFetching(true);
    setMessage(null);
    try {
      const res = await fetch('/api/currencies/fetch-latest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apply: applyDirectly }),
      });
      const data = await res.json();
      if (res.ok) {
        setFetchedInfo({
          USD: data.USD,
          EUR: data.EUR,
          source: data.source,
          asOf: data.asOf,
        });
        setDraftRates({
          USD: String(data.USD),
          EUR: String(data.EUR),
        });
        if (applyDirectly) {
          await refreshRates();
          setMessage({
            type: 'success',
            text: `最新相場（USD = ¥${data.USD} / EUR = ¥${data.EUR}・取得元: ${data.source}）を取得し保存しました。`,
          });
        } else {
          setMessage({
            type: 'success',
            text: `最新相場（USD = ¥${data.USD} / EUR = ¥${data.EUR}・取得元: ${data.source}）を入力欄に反映しました。必要に応じて丸め調整のうえ「社内レートを保存」を押してください。`,
          });
        }
      } else {
        setMessage({ type: 'error', text: data.error || '最新相場の取得に失敗しました' });
      }
    } catch {
      setMessage({ type: 'error', text: '通信エラーにより最新相場を取得できませんでした' });
    } finally {
      setFetching(false);
    }
  };

  const simRate = Number(draftRates[simCurrency]) || (simCurrency === 'USD' ? 150 : 165);
  const simJpy = Math.round((Number(simAmount) || 0) * simRate);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            通貨・社内為替レート設定
          </h1>
          <p className="text-sm text-slate-500">
            JPY（基準通貨）・USD・EUR の社内換算レートを管理します。ダッシュボードやAI分析の総額はここで設定したレートで円換算集計されます。
          </p>
        </div>
        {canDelete && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={fetching}
              onClick={() => handleFetchLatest(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3.5 py-2 text-sm font-semibold text-[#0b5cab] hover:bg-sky-100 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${fetching ? 'animate-spin' : ''}`} />
              {fetching ? '取得中...' : '最新相場を取得（プレビュー）'}
            </button>
            <button
              type="button"
              disabled={fetching}
              onClick={() => handleFetchLatest(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#084887] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${fetching ? 'animate-spin' : ''}`} />
              最新相場を取得して即反映
            </button>
          </div>
        )}
      </div>

      {!canDelete && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          現在のロールでは閲覧専用です。為替レートの変更および最新相場の取得は ADMIN / MANAGER 権限で行えます。
        </div>
      )}

      {message && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
            message.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Rates Table & Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-[#0b5cab]" />
              <h2 className="text-sm font-semibold text-slate-900">登録通貨・社内換算レート</h2>
            </div>
            <span className="text-xs text-slate-400">基準通貨: JPY（日本円）</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">通貨</th>
                  <th className="px-4 py-3 font-medium">区分</th>
                  <th className="px-4 py-3 font-medium">社内換算レート（対 JPY）</th>
                  <th className="px-4 py-3 font-medium">最終更新</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rates.map((r) => (
                  <tr key={r.code} className="hover:bg-slate-50/50">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 font-bold text-slate-700">
                          {r.symbol}
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900">{r.code}</div>
                          <div className="text-xs text-slate-500">{r.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {r.isBase ? (
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#0b5cab]">
                          基準通貨
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                          外貨
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {r.isBase ? (
                        <span className="font-mono text-sm font-semibold text-slate-700">
                          1 JPY = ¥1.00（固定）
                        </span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500 whitespace-nowrap">
                            1 {r.code} = ¥
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            disabled={!canDelete}
                            value={draftRates[r.code] ?? String(r.rateToJpy)}
                            onChange={(e) =>
                              setDraftRates((prev) => ({ ...prev, [r.code]: e.target.value }))
                            }
                            className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-right font-mono text-sm font-semibold text-slate-900 focus:border-[#0b5cab] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                          />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      <div>
                        {r.updatedAt
                          ? new Date(r.updatedAt).toLocaleString('ja-JP', {
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </div>
                      {r.updatedBy && <div className="text-[11px] text-slate-400">{r.updatedBy}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {canDelete && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
              <span className="text-xs text-slate-500">
                期初予算レート（例：150円 / 165円）への手動固定も、実勢レートの反映も可能です
              </span>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#084887] disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? '保存中...' : '社内レートを保存'}
              </button>
            </div>
          )}
        </form>

        {/* Conversion Simulator & Live Source Info */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Calculator className="h-4 w-4 text-[#0b5cab]" />
              円換算シミュレーター
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">通貨</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['USD', 'EUR'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setSimCurrency(code)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                        simCurrency === code
                          ? 'border-[#0b5cab] bg-blue-50 text-[#0b5cab]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {code === 'USD' ? 'USD ($)' : 'EUR (€)'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  外貨金額（{simCurrency}）
                </label>
                <input
                  type="number"
                  value={simAmount}
                  onChange={(e) => setSimAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-right font-mono text-sm focus:border-[#0b5cab] focus:outline-none"
                />
              </div>
              <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-3.5">
                <div className="text-[11px] text-slate-500">
                  {formatCurrency(Number(simAmount) || 0, simCurrency)} × ¥{simRate}
                </div>
                <div className="mt-1 text-xl font-bold text-[#0b5cab]">
                  {formatCurrency(simJpy, 'JPY')}
                </div>
              </div>
            </div>
          </div>

          {fetchedInfo && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 text-xs text-slate-700 space-y-1">
              <div className="font-semibold text-sky-900">直近取得した市場レート</div>
              <div>取得元: {fetchedInfo.source}</div>
              {fetchedInfo.asOf && <div>基準日: {fetchedInfo.asOf}</div>}
              <div className="pt-1 font-mono font-semibold text-slate-900">
                1 USD = ¥{fetchedInfo.USD} / 1 EUR = ¥{fetchedInfo.EUR}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
