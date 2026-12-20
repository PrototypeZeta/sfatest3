'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  Building2,
  GitBranch,
  Camera,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Modal } from '@/components/Modal';
import { BusinessCardScanModal } from '@/components/BusinessCardScanModal';
import { useAuth } from '@/components/AuthContext';
import {
  ACCOUNT_CATEGORIES,
  SALES_CHANNELS,
  ACCOUNT_STATUSES,
  CURRENCIES,
  getAccountCategoryMeta,
  getSalesChannelMeta,
  getAccountStatusMeta,
} from '@/lib/constants';

interface AccountRef {
  id: string;
  code: string;
  name: string;
}

interface Account {
  id: string;
  code: string;
  erpCode?: string | null;
  name: string;
  nameEn?: string | null;
  nameKana?: string | null;
  shortName?: string | null;
  accountCategory: string;
  salesChannel: string;
  accountStatus: string;
  country?: string | null;
  currency?: string | null;
  industry?: string | null;
  website?: string | null;
  phone?: string | null;
  address?: string | null;
  rank: string;
  monthlyVisitTarget?: number | null;
  description?: string | null;
  parentAccountId?: string | null;
  parentAccount?: AccountRef | null;
  distributorAccountId?: string | null;
  distributorAccount?: AccountRef | null;
  repAccountId?: string | null;
  repAccount?: AccountRef | null;
  emsAccountId?: string | null;
  emsAccount?: AccountRef | null;
  ownerId?: string | null;
  owner?: { id: string; name: string } | null;
  _count: { contacts: number; opportunities: number; childAccounts: number };
}

interface User {
  id: string;
  name: string;
}

const EMPTY_FORM = {
  erpCode: '',
  name: '',
  nameEn: '',
  nameKana: '',
  accountCategory: 'SET_MAKER',
  salesChannel: 'DIRECT',
  accountStatus: 'ACTIVE',
  country: '日本',
  currency: 'JPY',
  industry: '',
  website: '',
  phone: '',
  address: '',
  rank: 'B',
  monthlyVisitTarget: '',
  parentAccountId: '',
  distributorAccountId: '',
  repAccountId: '',
  emsAccountId: '',
  ownerId: '',
  description: '',
};

export default function AccountsPage() {
  const { canDelete } = useAuth();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [allAccounts, setAllAccounts] = useState<Account[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadData = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (categoryFilter !== 'ALL') params.set('accountCategory', categoryFilter);
    if (channelFilter !== 'ALL') params.set('salesChannel', channelFilter);
    if (statusFilter !== 'ALL') params.set('accountStatus', statusFilter);

    const [accRes, allAccRes, userRes] = await Promise.all([
      fetch(`/api/accounts?${params.toString()}`),
      fetch('/api/accounts'),
      fetch('/api/users'),
    ]);
    if (accRes.ok) setAccounts(await accRes.json());
    if (allAccRes.ok) setAllAccounts(await allAccRes.json());
    if (userRes.ok) setUsers(await userRes.json());
  }, [search, categoryFilter, channelFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingAccount(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (acc: Account) => {
    setEditingAccount(acc);
    setForm({
      erpCode: acc.erpCode ?? '',
      name: acc.name,
      nameEn: acc.nameEn ?? '',
      nameKana: acc.nameKana ?? '',
      accountCategory: acc.accountCategory || 'SET_MAKER',
      salesChannel: acc.salesChannel || 'DIRECT',
      accountStatus: acc.accountStatus || 'ACTIVE',
      country: acc.country ?? '',
      currency: acc.currency || 'JPY',
      industry: acc.industry ?? '',
      website: acc.website ?? '',
      phone: acc.phone ?? '',
      address: acc.address ?? '',
      rank: acc.rank || 'B',
      monthlyVisitTarget:
        acc.monthlyVisitTarget !== null && acc.monthlyVisitTarget !== undefined
          ? String(acc.monthlyVisitTarget)
          : '',
      parentAccountId: acc.parentAccountId ?? acc.parentAccount?.id ?? '',
      distributorAccountId: acc.distributorAccountId ?? acc.distributorAccount?.id ?? '',
      repAccountId: acc.repAccountId ?? acc.repAccount?.id ?? '',
      emsAccountId: acc.emsAccountId ?? acc.emsAccount?.id ?? '',
      ownerId: acc.ownerId ?? acc.owner?.id ?? '',
      description: acc.description ?? '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingAccount ? `/api/accounts/${editingAccount.id}` : '/api/accounts';
    const method = editingAccount ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      setEditingAccount(null);
      setForm(EMPTY_FORM);
      loadData();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || '取引先の保存に失敗しました');
    }
  };

  const handleDelete = async (acc: Account) => {
    if (
      !confirm(
        `取引先「${acc.name}」を削除しますか？関連する商談・責任者・活動履歴も削除されます。`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/accounts/${acc.id}`, { method: 'DELETE' });
    if (res.ok) {
      loadData();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || '削除に失敗しました');
    }
  };

  const selectableAccounts = allAccounts.filter((a) => a.id !== editingAccount?.id);
  const distributorOptions = selectableAccounts.filter((a) => a.accountCategory === 'DISTRIBUTOR');
  const repOptions = selectableAccounts.filter((a) => a.accountCategory === 'REP');
  const emsOptions = selectableAccounts.filter((a) => a.accountCategory === 'EMS');

  const hasFilters =
    categoryFilter !== 'ALL' ||
    channelFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    search.trim() !== '';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">取引先管理</h1>
          <p className="text-sm text-slate-500">
            基幹取引先コード・取引先分類（セットメーカー/代理店/REP/EMS）・商流・グループ階層・案件フォルダを一元管理
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCardModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3.5 py-2 text-sm font-semibold text-[#0b5cab] hover:bg-sky-100"
          >
            <Camera className="h-4 w-4" />
            名刺スキャン登録
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#084887]"
          >
            <Plus className="h-4 w-4" />
            新規取引先登録
          </button>
        </div>
      </div>

      <BusinessCardScanModal
        open={cardModalOpen}
        onClose={() => setCardModalOpen(false)}
        defaultMode="ACCOUNT_CONTACT"
        onRegistered={() => loadData()}
      />

      {/* Filter Bar */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">全 {accounts.length} 社</span>
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              aria-label="商流で絞り込み"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0b5cab] focus:outline-none"
            >
              <option value="ALL">商流: すべて</option>
              {SALES_CHANNELS.map((sc) => (
                <option key={sc.key} value={sc.key}>
                  {sc.label}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="取引状態で絞り込み"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0b5cab] focus:outline-none"
            >
              <option value="ALL">取引状態: すべて</option>
              {ACCOUNT_STATUSES.map((st) => (
                <option key={st.key} value={st.key}>
                  {st.label}
                </option>
              ))}
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('ALL');
                  setChannelFilter('ALL');
                  setStatusFilter('ALL');
                  setSearch('');
                }}
                className="text-xs font-medium text-slate-500 hover:text-[#0b5cab]"
              >
                条件クリア
              </button>
            )}
          </div>

          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="社名・カナ・基幹コード・業種で検索"
              className="w-full rounded-lg border border-slate-200 py-1.5 pl-9 pr-3 text-sm focus:border-[#0b5cab] focus:outline-none"
            />
          </div>
        </div>

        {/* Account Category Quick Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
          <span className="mr-1 text-[11px] font-semibold text-slate-400">取引先分類:</span>
          {[{ key: 'ALL', shortLabel: 'すべて' }, ...ACCOUNT_CATEGORIES].map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategoryFilter(cat.key)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                categoryFilter === cat.key
                  ? 'bg-[#0b5cab] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <th className="px-4 py-3 font-medium whitespace-nowrap">コード / 基幹コード</th>
                <th className="px-4 py-3 font-medium">取引先名</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">分類 / 商流</th>
                <th className="px-4 py-3 font-medium">経由先・親グループ</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">ランク / 状態</th>
                <th className="px-4 py-3 font-medium text-right whitespace-nowrap">担当 / 商談</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">主幹担当</th>
                <th className="px-4 py-3 font-medium text-right whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accounts.map((acc) => {
                const cat = getAccountCategoryMeta(acc.accountCategory);
                const ch = getSalesChannelMeta(acc.salesChannel);
                const st = getAccountStatusMeta(acc.accountStatus);
                return (
                  <tr key={acc.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-xs">
                      <div className="text-slate-600">{acc.code}</div>
                      {acc.erpCode ? (
                        <div className="text-[11px] font-semibold text-[#0b5cab]">
                          基幹: {acc.erpCode}
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-300">基幹未設定</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/accounts/${acc.id}`}
                        className="inline-flex items-start gap-2 font-medium text-slate-900 hover:text-[#0b5cab]"
                      >
                        <Building2 className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                        <div>
                          <div>{acc.name}</div>
                          {(acc.nameEn || acc.industry) && (
                            <div className="text-xs text-slate-400">
                              {[acc.nameEn, acc.industry].filter(Boolean).join(' ・ ')}
                            </div>
                          )}
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1">
                        <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${cat.badgeClass}`}>
                          {cat.shortLabel}
                        </span>
                        <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${ch.badgeClass}`}>
                          {ch.shortLabel}
                        </span>
                        {acc.currency && acc.currency !== 'JPY' && (
                          <span className="rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                            {acc.currency}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 space-y-0.5">
                      {acc.parentAccount && (
                        <div>
                          <Link
                            href={`/accounts/${acc.parentAccount.id}`}
                            className="inline-flex items-center gap-1 text-[#0b5cab] hover:underline"
                          >
                            <GitBranch className="h-3 w-3 shrink-0" />
                            親: {acc.parentAccount.name}
                          </Link>
                        </div>
                      )}
                      {acc.distributorAccount && (
                        <div className="text-[11px] text-amber-800">
                          代理店:{' '}
                          <Link
                            href={`/accounts/${acc.distributorAccount.id}`}
                            className="hover:underline"
                          >
                            {acc.distributorAccount.name}
                          </Link>
                        </div>
                      )}
                      {acc.repAccount && (
                        <div className="text-[11px] text-violet-700">
                          REP:{' '}
                          <Link href={`/accounts/${acc.repAccount.id}`} className="hover:underline">
                            {acc.repAccount.name}
                          </Link>
                        </div>
                      )}
                      {acc.emsAccount && (
                        <div className="text-[11px] text-teal-700">
                          EMS:{' '}
                          <Link href={`/accounts/${acc.emsAccount.id}`} className="hover:underline">
                            {acc.emsAccount.name}
                          </Link>
                        </div>
                      )}
                      {!acc.parentAccount &&
                        !acc.distributorAccount &&
                        !acc.repAccount &&
                        !acc.emsAccount && <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold ${
                            acc.rank === 'S'
                              ? 'bg-amber-100 text-amber-800'
                              : acc.rank === 'A'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {acc.rank}
                        </span>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${st.badgeClass}`}>
                          {st.label}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right text-xs text-slate-600">
                      <div>
                        {acc._count.contacts}名 / {acc._count.opportunities}件
                      </div>
                      {acc.monthlyVisitTarget && (
                        <div className="text-[10px] text-slate-400">
                          目標 月{acc.monthlyVisitTarget}回
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">
                      {acc.owner?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(acc)}
                          title="取引先を編集"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3 w-3" />
                          編集
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(acc)}
                            title="取引先を削除"
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Account Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingAccount(null);
        }}
        title={
          editingAccount ? `取引先情報の編集（${editingAccount.code}）` : '新規取引先登録'
        }
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">取引先名 *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                基幹システム取引先コード (ERP)
              </label>
              <input
                value={form.erpCode}
                onChange={(e) => setForm({ ...form, erpCode: e.target.value })}
                placeholder="例: ERP-10001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">カナ表記</label>
              <input
                value={form.nameKana}
                onChange={(e) => setForm({ ...form, nameKana: e.target.value })}
                placeholder="例: アペックスモビリティ"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">英語表記</label>
              <input
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>

            {/* B2B Classification & Sales Channel Box */}
            <div className="sm:col-span-2 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  取引先分類
                </label>
                <select
                  value={form.accountCategory}
                  onChange={(e) => setForm({ ...form, accountCategory: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  {ACCOUNT_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  商流区分
                </label>
                <select
                  value={form.salesChannel}
                  onChange={(e) => setForm({ ...form, salesChannel: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  {SALES_CHANNELS.map((sc) => (
                    <option key={sc.key} value={sc.key}>
                      {sc.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  取引状態
                </label>
                <select
                  value={form.accountStatus}
                  onChange={(e) => setForm({ ...form, accountStatus: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  {ACCOUNT_STATUSES.map((st) => (
                    <option key={st.key} value={st.key}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Partner Links */}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                経由代理店・商社
              </label>
              <select
                value={form.distributorAccountId}
                onChange={(e) => setForm({ ...form, distributorAccountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">なし（直販または未設定）</option>
                {distributorOptions.length > 0 && (
                  <optgroup label="代理店・商社">
                    {distributorOptions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="すべての取引先">
                  {selectableAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">担当 REP</label>
              <select
                value={form.repAccountId}
                onChange={(e) => setForm({ ...form, repAccountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">なし</option>
                {repOptions.length > 0 && (
                  <optgroup label="REP">
                    {repOptions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="すべての取引先">
                  {selectableAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">EMS先</label>
              <select
                value={form.emsAccountId}
                onChange={(e) => setForm({ ...form, emsAccountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">なし</option>
                {emsOptions.length > 0 && (
                  <optgroup label="EMS・受託製造">
                    {emsOptions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="すべての取引先">
                  {selectableAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                親取引先（グループ）
              </label>
              <select
                value={form.parentAccountId}
                onChange={(e) => setForm({ ...form, parentAccountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">なし</option>
                {selectableAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">業種</label>
              <input
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">所在国</label>
              <input
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                placeholder="例: 日本 / アメリカ / ドイツ"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">標準取引通貨</label>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">ランク</label>
              <select
                value={form.rank}
                onChange={(e) => setForm({ ...form, rank: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="S">S（最重点）</option>
                <option value="A">A（重点）</option>
                <option value="B">B（標準）</option>
                <option value="C">C（一般）</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                月間目標訪問回数（回/月）
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="例: 2"
                value={form.monthlyVisitTarget}
                onChange={(e) => setForm({ ...form, monthlyVisitTarget: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">主幹担当</label>
              <select
                value={form.ownerId}
                onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">未設定</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">電話番号</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">住所</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">概要・メモ</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                setEditingAccount(null);
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-medium text-white hover:bg-[#084887]"
            >
              {editingAccount ? '更新する' : '登録する'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
