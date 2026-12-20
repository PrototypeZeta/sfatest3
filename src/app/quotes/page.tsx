'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { Modal } from '@/components/Modal';
import { useAuth } from '@/components/AuthContext';
import { useCurrency } from '@/components/CurrencyContext';
import { CURRENCIES, QUOTE_STATUSES, formatCurrency, formatDate } from '@/lib/constants';

interface QuoteItem {
  id: string;
  productId?: string | null;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

interface Quote {
  id: string;
  quoteNumber: string;
  title: string;
  status: string;
  issueDate: string;
  validUntil?: string | null;
  totalAmount: number;
  currency?: string | null;
  notes?: string | null;
  account: { id: string; name: string };
  opportunity?: { id: string; name: string } | null;
  items: QuoteItem[];
}

interface Product {
  id: string;
  code: string;
  name: string;
  unitPrice: number;
  currency?: string | null;
}

interface OptionItem {
  id: string;
  name: string;
  currency?: string | null;
}

interface EditableItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

const EMPTY_FORM = {
  title: '',
  accountId: '',
  opportunityId: '',
  status: 'DRAFT',
  currency: 'JPY',
  validUntil: '',
  notes: '',
};

const EMPTY_ITEM: EditableItem = {
  productId: '',
  productName: '',
  quantity: 1,
  unitPrice: 0,
};

export default function QuotesPage() {
  const { canDelete } = useAuth();
  const { formatJpyEquivalent } = useCurrency();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [accounts, setAccounts] = useState<OptionItem[]>([]);
  const [opportunities, setOpportunities] = useState<OptionItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState<Quote | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);
  const [items, setItems] = useState<EditableItem[]>([{ ...EMPTY_ITEM }]);

  const loadData = useCallback(async () => {
    const [qRes, aRes, oRes, pRes] = await Promise.all([
      fetch('/api/quotes'),
      fetch('/api/accounts'),
      fetch('/api/opportunities'),
      fetch('/api/products'),
    ]);
    if (qRes.ok) setQuotes(await qRes.json());
    if (aRes.ok) setAccounts(await aRes.json());
    if (oRes.ok) setOpportunities(await oRes.json());
    if (pRes.ok) setProducts(await pRes.json());
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingQuote(null);
    setForm(EMPTY_FORM);
    setItems([{ ...EMPTY_ITEM }]);
    setModalOpen(true);
  };

  const openEditModal = (q: Quote) => {
    setEditingQuote(q);
    setForm({
      title: q.title || '',
      accountId: q.account?.id || '',
      opportunityId: q.opportunity?.id || '',
      status: q.status || 'DRAFT',
      currency: q.currency || 'JPY',
      validUntil: q.validUntil ? q.validUntil.slice(0, 10) : '',
      notes: q.notes || '',
    });
    setItems(
      q.items.length > 0
        ? q.items.map((it) => ({
            productId: it.productId || '',
            productName: it.productName || '',
            quantity: it.quantity || 1,
            unitPrice: it.unitPrice || 0,
          }))
        : [{ ...EMPTY_ITEM }]
    );
    setModalOpen(true);
  };

  const handleProductSelect = (index: number, productId: string) => {
    const prod = products.find((p) => p.id === productId);
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              ...item,
              productId,
              productName: prod ? prod.name : item.productName,
              unitPrice: prod ? prod.unitPrice : item.unitPrice,
            }
          : item
      )
    );
  };

  const totalPreview = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingQuote ? `/api/quotes/${editingQuote.id}` : '/api/quotes';
      const method = editingQuote ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, items }),
      });
      if (res.ok) {
        setModalOpen(false);
        setEditingQuote(null);
        setForm(EMPTY_FORM);
        setItems([{ ...EMPTY_ITEM }]);
        loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (q: Quote, newStatus: string) => {
    setUpdatingStatusId(q.id);
    try {
      const res = await fetch(`/api/quotes/${q.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setQuotes((prev) =>
          prev.map((item) => (item.id === q.id ? { ...item, status: newStatus } : item))
        );
      }
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleDelete = async (q: Quote) => {
    if (!confirm(`見積書「${q.quoteNumber} ${q.title}」を削除しますか？`)) return;
    const res = await fetch(`/api/quotes/${q.id}`, { method: 'DELETE' });
    if (res.ok) {
      loadData();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || '削除に失敗しました');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">見積り管理</h1>
          <p className="text-sm text-slate-500">
            商談・製品マスタと連動した見積書作成・編集・ステータス管理と明細金額の自動集計
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#084887]"
        >
          <Plus className="h-4 w-4" />
          新規見積作成
        </button>
      </div>

      <div className="space-y-4">
        {quotes.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
            見積書がまだ登録されていません
          </div>
        ) : (
          quotes.map((q) => (
            <div key={q.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-400">{q.quoteNumber}</span>
                    <select
                      aria-label="見積ステータス変更"
                      value={q.status}
                      disabled={updatingStatusId === q.id}
                      onChange={(e) => handleStatusChange(q, e.target.value)}
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium focus:border-[#0b5cab] focus:outline-none disabled:opacity-50 ${
                        q.status === 'ACCEPTED'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : q.status === 'PRESENTED'
                          ? 'border-blue-200 bg-blue-50 text-blue-700'
                          : q.status === 'REJECTED'
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : 'border-slate-200 bg-slate-100 text-slate-700'
                      }`}
                    >
                      {QUOTE_STATUSES.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-slate-900">{q.title}</h2>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
                    <Link
                      href={`/accounts/${q.account.id}`}
                      className="text-[#0b5cab] hover:underline"
                    >
                      取引先: {q.account.name}
                    </Link>
                    {q.opportunity && (
                      <Link
                        href={`/opportunities/${q.opportunity.id}`}
                        className="text-[#0b5cab] hover:underline"
                      >
                        商談: {q.opportunity.name}
                      </Link>
                    )}
                    <span>発行日: {formatDate(q.issueDate)}</span>
                    <span>有効期限: {formatDate(q.validUntil)}</span>
                  </div>
                  {q.notes && (
                    <p className="mt-1.5 whitespace-pre-wrap text-xs text-slate-500">{q.notes}</p>
                  )}
                </div>
                <div className="flex items-start gap-3">
                  <div className="text-right">
                    <div className="text-xs text-slate-400">
                      見積合計 ({q.currency || 'JPY'})
                    </div>
                    <div className="text-lg font-bold text-slate-900">
                      {formatCurrency(q.totalAmount, q.currency)}
                    </div>
                    {q.currency && q.currency !== 'JPY' && (
                      <div className="text-[11px] text-slate-400">
                        {formatJpyEquivalent(q.totalAmount, q.currency)}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(q)}
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0b5cab]"
                      title="見積を編集"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(q)}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="見積を削除"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {q.items.length > 0 && (
                <div className="mt-4 overflow-x-auto rounded-lg border border-slate-100 bg-slate-50/70">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="px-3 py-2 font-medium">品目 / 製品名</th>
                        <th className="px-3 py-2 font-medium text-right">数量</th>
                        <th className="px-3 py-2 font-medium text-right">単価</th>
                        <th className="px-3 py-2 font-medium text-right">小計</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70">
                      {q.items.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2 font-medium text-slate-800">
                            {item.productName}
                          </td>
                          <td className="px-3 py-2 text-right text-slate-600">{item.quantity}</td>
                          <td className="px-3 py-2 text-right text-slate-600">
                            {formatCurrency(item.unitPrice, q.currency)}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-slate-900">
                            {formatCurrency(item.subtotal, q.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingQuote(null);
        }}
        title={editingQuote ? `見積書を編集（${editingQuote.quoteNumber}）` : '新規見積作成'}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">見積件名 *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">取引先 *</label>
              <select
                required
                value={form.accountId}
                onChange={(e) => {
                  const selected = accounts.find((a) => a.id === e.target.value);
                  setForm({
                    ...form,
                    accountId: e.target.value,
                    ...(!editingQuote && selected?.currency ? { currency: selected.currency } : {}),
                  });
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              >
                <option value="">取引先を選択...</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                    {a.currency && a.currency !== 'JPY' ? ` (${a.currency})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">関連商談</label>
              <select
                value={form.opportunityId}
                onChange={(e) => setForm({ ...form, opportunityId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              >
                <option value="">未選択</option>
                {opportunities.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">ステータス</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              >
                {QUOTE_STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">見積通貨</label>
                <select
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">有効期限</label>
                <input
                  type="date"
                  value={form.validUntil}
                  onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">備考・条件</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="納期・支払条件・特記事項など"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">見積明細</span>
              <button
                type="button"
                onClick={() => setItems([...items, { ...EMPTY_ITEM }])}
                className="text-xs font-medium text-[#0b5cab] hover:underline"
              >
                + 明細行を追加
              </button>
            </div>
            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={item.productId}
                  onChange={(e) => handleProductSelect(idx, e.target.value)}
                  className="col-span-4 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                >
                  <option value="">製品マスタから選択...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} - {p.name}
                    </option>
                  ))}
                </select>
                <input
                  value={item.productName}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it, i) => (i === idx ? { ...it, productName: e.target.value } : it))
                    )
                  }
                  placeholder="品目名 *"
                  required
                  className="col-span-3 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it, i) =>
                        i === idx ? { ...it, quantity: Number(e.target.value) } : it
                      )
                    )
                  }
                  placeholder="数量"
                  className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs text-right"
                />
                <input
                  type="number"
                  value={item.unitPrice}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it, i) =>
                        i === idx ? { ...it, unitPrice: Number(e.target.value) } : it
                      )
                    )
                  }
                  placeholder="単価"
                  className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs text-right"
                />
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  disabled={items.length === 1}
                  className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600 disabled:opacity-30"
                  title="明細行を削除"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <div className="flex flex-col items-end pt-2">
              <div className="text-sm font-bold text-slate-900">
                合計金額: {formatCurrency(totalPreview, form.currency)}
              </div>
              {form.currency !== 'JPY' && (
                <div className="text-xs text-slate-400">
                  {formatJpyEquivalent(totalPreview, form.currency)}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                setEditingQuote(null);
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-medium text-white hover:bg-[#084887] disabled:opacity-50"
            >
              {saving ? '保存中...' : editingQuote ? '更新する' : '作成する'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
