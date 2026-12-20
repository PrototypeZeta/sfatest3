'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Plus, Package, Pencil, Trash2, Search } from 'lucide-react';
import { Modal } from '@/components/Modal';
import { useAuth } from '@/components/AuthContext';
import { useCurrency } from '@/components/CurrencyContext';
import { CURRENCIES, formatCurrency } from '@/lib/constants';

interface Product {
  id: string;
  code: string;
  name: string;
  category: string;
  series?: string | null;
  unitPrice: number;
  currency?: string | null;
  unit: string;
  specSummary?: string | null;
  active?: boolean;
}

const EMPTY_FORM = {
  code: '',
  name: '',
  category: '',
  series: '',
  unitPrice: '',
  currency: 'JPY',
  unit: '式',
  specSummary: '',
  active: true,
};

export default function ProductsPage() {
  const { canDelete } = useAuth();
  const { formatJpyEquivalent } = useCurrency();
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadData = useCallback(async () => {
    const res = await fetch('/api/products');
    if (res.ok) setProducts(await res.json());
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.code.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.series || '').toLowerCase().includes(q) ||
        (p.specSummary || '').toLowerCase().includes(q)
    );
  }, [products, search]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setForm({
      code: p.code || '',
      name: p.name || '',
      category: p.category || '',
      series: p.series || '',
      unitPrice: String(p.unitPrice ?? 0),
      currency: p.currency || 'JPY',
      unit: p.unit || '式',
      specSummary: p.specSummary || '',
      active: p.active ?? true,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingProduct ? `/api/products/${editingProduct.id}` : '/api/products';
      const method = editingProduct ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setModalOpen(false);
        setEditingProduct(null);
        setForm(EMPTY_FORM);
        loadData();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || '保存に失敗しました（製品コードの重複などをご確認ください）');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Product) => {
    if (!confirm(`製品「${p.code} ${p.name}」を削除しますか？`)) return;
    const res = await fetch(`/api/products/${p.id}`, { method: 'DELETE' });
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
          <h1 className="text-xl font-bold tracking-tight text-slate-900">製品マスタ</h1>
          <p className="text-sm text-slate-500">
            見積り・商談で共通利用する標準製品・サービス・スペック情報の登録・編集・管理
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#084887]"
        >
          <Plus className="h-4 w-4" />
          新規製品登録
        </button>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="製品コード・製品名・カテゴリ・スペックで検索"
            className="w-full rounded-lg border border-slate-200 py-1.5 pl-9 pr-3 text-sm focus:border-[#0b5cab] focus:outline-none"
          />
        </div>
        <span className="text-xs text-slate-400">{filteredProducts.length} 件</span>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <th className="px-4 py-3 font-medium">製品コード</th>
                <th className="px-4 py-3 font-medium">製品名</th>
                <th className="px-4 py-3 font-medium">カテゴリ / シリーズ</th>
                <th className="px-4 py-3 font-medium">仕様・スペック概要</th>
                <th className="px-4 py-3 font-medium text-right">標準単価</th>
                <th className="px-4 py-3 font-medium text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">
                    該当する製品がありません
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => (
                  <tr
                    key={p.id}
                    className={`hover:bg-slate-50/70 ${p.active === false ? 'opacity-60' : ''}`}
                  >
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {p.code}
                    </td>
                    <td className="px-4 py-3">
                      <div className="inline-flex items-center gap-2 font-medium text-slate-900">
                        <Package className="h-4 w-4 text-slate-400 shrink-0" />
                        <span>{p.name}</span>
                        {p.active === false && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                            無効
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{p.category}</div>
                      {p.series && <div className="text-slate-400">{p.series}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.specSummary ?? '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                      <div>
                        {formatCurrency(p.unitPrice, p.currency)}
                        <span className="ml-1 text-xs font-normal text-slate-400">/{p.unit}</span>
                      </div>
                      {p.currency && p.currency !== 'JPY' && (
                        <div className="text-[11px] font-normal text-slate-400">
                          {formatJpyEquivalent(p.unitPrice, p.currency)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0b5cab]"
                          title="製品を編集"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="製品を削除"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingProduct(null);
        }}
        title={editingProduct ? '製品情報を編集' : '新規製品登録'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                製品コード{editingProduct ? ' *' : ''}
              </label>
              <input
                required={Boolean(editingProduct)}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="空欄で自動採番"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">カテゴリ *</label>
              <input
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">製品名 *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">シリーズ</label>
              <input
                value={form.series}
                onChange={(e) => setForm({ ...form, series: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-12 gap-1.5">
              <div className="col-span-4">
                <label className="mb-1 block text-xs font-medium text-slate-700">通貨</label>
                <select
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs focus:border-[#0b5cab] focus:outline-none"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-5">
                <label className="mb-1 block text-xs font-medium text-slate-700">標準単価</label>
                <input
                  type="number"
                  value={form.unitPrice}
                  onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
                />
              </div>
              <div className="col-span-3">
                <label className="mb-1 block text-xs font-medium text-slate-700">単位</label>
                <input
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  placeholder="式"
                  className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">スペック概要</label>
              <textarea
                rows={2}
                value={form.specSummary}
                onChange={(e) => setForm({ ...form, specSummary: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            {editingProduct && (
              <div className="sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-[#0b5cab] focus:ring-[#0b5cab]"
                  />
                  有効な製品として扱う（オフにすると一覧上で「無効」表示）
                </label>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                setEditingProduct(null);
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
              {saving ? '保存中...' : editingProduct ? '更新する' : '登録する'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
