'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Plus, Search, Star, Camera, Pencil, Trash2 } from 'lucide-react';
import { Modal } from '@/components/Modal';
import { BusinessCardScanModal } from '@/components/BusinessCardScanModal';
import { useAuth } from '@/components/AuthContext';

interface Contact {
  id: string;
  accountId: string;
  lastName: string;
  firstName: string;
  department?: string | null;
  title?: string | null;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
  isKeyPerson: boolean;
  account: { id: string; name: string };
}

interface AccountOption {
  id: string;
  name: string;
}

const EMPTY_FORM = {
  accountId: '',
  lastName: '',
  firstName: '',
  department: '',
  title: '',
  email: '',
  phone: '',
  isKeyPerson: false,
  notes: '',
};

export default function ContactsPage() {
  const { canDelete } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [search, setSearch] = useState('');
  const [keyPersonOnly, setKeyPersonOnly] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [cardModalOpen, setCardModalOpen] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);

  const loadData = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    const [cRes, aRes] = await Promise.all([
      fetch(`/api/contacts?${params.toString()}`),
      fetch('/api/accounts'),
    ]);
    if (cRes.ok) setContacts(await cRes.json());
    if (aRes.ok) setAccounts(await aRes.json());
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingContact(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (c: Contact) => {
    setEditingContact(c);
    setForm({
      accountId: c.accountId || c.account.id,
      lastName: c.lastName,
      firstName: c.firstName,
      department: c.department ?? '',
      title: c.title ?? '',
      email: c.email ?? '',
      phone: c.phone ?? '',
      isKeyPerson: c.isKeyPerson,
      notes: c.notes ?? '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingContact ? `/api/contacts/${editingContact.id}` : '/api/contacts';
    const method = editingContact ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      setEditingContact(null);
      setForm(EMPTY_FORM);
      loadData();
    }
  };

  const handleToggleKeyPerson = async (c: Contact) => {
    setContacts((prev) =>
      prev.map((item) => (item.id === c.id ? { ...item, isKeyPerson: !c.isKeyPerson } : item))
    );
    const res = await fetch(`/api/contacts/${c.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isKeyPerson: !c.isKeyPerson }),
    });
    if (!res.ok) loadData();
  };

  const handleDelete = async (c: Contact) => {
    if (!confirm(`取引先責任者「${c.lastName} ${c.firstName}」を削除しますか？`)) return;
    const res = await fetch(`/api/contacts/${c.id}`, { method: 'DELETE' });
    if (res.ok) {
      loadData();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || '削除に失敗しました');
    }
  };

  const visibleContacts = keyPersonOnly ? contacts.filter((c) => c.isKeyPerson) : contacts;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">取引先責任者</h1>
          <p className="text-sm text-slate-500">
            顧客側の決裁者・キーマン（★クリックで切替可）・面談担当者を管理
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
            新規責任者登録
          </button>
        </div>
      </div>

      <BusinessCardScanModal
        open={cardModalOpen}
        onClose={() => setCardModalOpen(false)}
        defaultMode="ACCOUNT_CONTACT"
        onRegistered={() => loadData()}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="text-xs font-medium text-slate-500">全 {visibleContacts.length} 名</div>
          <button
            type="button"
            onClick={() => setKeyPersonOnly((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              keyPersonOnly
                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Star className={`h-3 w-3 ${keyPersonOnly ? 'fill-amber-500 text-amber-500' : ''}`} />
            キーマンのみ表示
          </button>
        </div>
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="氏名・部署・メールで検索"
            className="w-full rounded-lg border border-slate-200 py-1.5 pl-9 pr-3 text-sm focus:border-[#0b5cab] focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <th className="px-4 py-3 font-medium">氏名 / キーマン</th>
                <th className="px-4 py-3 font-medium">取引先</th>
                <th className="px-4 py-3 font-medium">部署 / 役職</th>
                <th className="px-4 py-3 font-medium">メール</th>
                <th className="px-4 py-3 font-medium">電話</th>
                <th className="px-4 py-3 font-medium text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleContacts.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="inline-flex items-center gap-2 font-medium text-slate-900">
                      <button
                        type="button"
                        onClick={() => handleToggleKeyPerson(c)}
                        title={
                          c.isKeyPerson
                            ? 'キーマン指定を解除'
                            : '決裁者・キーマンとしてマーク'
                        }
                        className="rounded p-0.5 hover:bg-amber-50"
                      >
                        <Star
                          className={`h-4 w-4 transition-colors ${
                            c.isKeyPerson
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 hover:text-amber-400'
                          }`}
                        />
                      </button>
                      <span>
                        {c.lastName} {c.firstName}
                      </span>
                      {c.isKeyPerson && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                          Key
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/accounts/${c.account.id}`}
                      className="text-[#0b5cab] hover:underline"
                    >
                      {c.account.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {c.department ?? '—'} / {c.title ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{c.email ?? '—'}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                    {c.phone ?? '—'}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3 w-3" />
                        編集
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          title="削除"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingContact(null);
        }}
        title={editingContact ? '取引先責任者の編集' : '新規取引先責任者登録'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">取引先 *</label>
              <select
                required
                value={form.accountId}
                onChange={(e) => setForm({ ...form, accountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              >
                <option value="">取引先を選択...</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">姓 *</label>
              <input
                required
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">名</label>
              <input
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">部署</label>
              <input
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">役職</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">メール</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">電話</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">メモ</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <input
                id="isKeyPerson"
                type="checkbox"
                checked={form.isKeyPerson}
                onChange={(e) => setForm({ ...form, isKeyPerson: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-[#0b5cab]"
              />
              <label htmlFor="isKeyPerson" className="text-sm text-slate-700">
                決裁者・キーマンとしてマーク（★）
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                setEditingContact(null);
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-medium text-white hover:bg-[#084887]"
            >
              {editingContact ? '保存する' : '登録する'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
