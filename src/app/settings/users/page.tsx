'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Shield, ShieldAlert, Pencil } from 'lucide-react';
import { Modal } from '@/components/Modal';
import { useAuth } from '@/components/AuthContext';

interface UserRow {
  id: string;
  code: string;
  name: string;
  email: string;
  department: string;
  responsibilitySummary?: string | null;
  role: 'ADMIN' | 'MANAGER' | 'SALES';
  active: boolean;
}

export default function UsersSettingsPage() {
  const { user: currentUser, canManageUsers } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    department: '',
    responsibilitySummary: '',
    role: 'SALES',
    password: 'password123',
  });

  // Edit existing user modal state
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    department: '',
    responsibilitySummary: '',
    role: 'SALES' as UserRow['role'],
    password: '',
  });

  const loadUsers = useCallback(async () => {
    const res = await fetch('/api/users?all=true');
    if (res.ok) setUsers(await res.json());
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({
        name: '',
        email: '',
        department: '',
        responsibilitySummary: '',
        role: 'SALES',
        password: 'password123',
      });
      loadUsers();
    }
  };

  const handleUpdate = async (
    id: string,
    patch: Partial<UserRow> & { password?: string }
  ) => {
    const res = await fetch(`/api/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      loadUsers();
      return true;
    }
    const err = await res.json().catch(() => ({}));
    alert(err.error || 'ユーザーの更新に失敗しました');
    return false;
  };

  const activeAdminCount = users.filter((u) => u.role === 'ADMIN' && u.active).length;

  const handleToggleActive = async (u: UserRow) => {
    if (u.active) {
      if (currentUser?.id === u.id) {
        alert('ログイン中の自分自身のアカウントは無効化できません。');
        return;
      }
      if (u.role === 'ADMIN' && activeAdminCount <= 1) {
        alert('最後の有効な管理者（ADMIN）は無効化できません。');
        return;
      }
      if (!confirm(`ユーザー「${u.name}」を無効にしますか？（無効にするとログインできなくなります）`)) {
        return;
      }
    }
    await handleUpdate(u.id, { active: !u.active });
  };

  const openEditModal = (u: UserRow) => {
    setEditingUser(u);
    setEditForm({
      name: u.name,
      department: u.department,
      responsibilitySummary: u.responsibilitySummary ?? '',
      role: u.role,
      password: '',
    });
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const payload: Partial<UserRow> & { password?: string } = {
      name: editForm.name,
      department: editForm.department,
      responsibilitySummary: editForm.responsibilitySummary,
      role: editForm.role,
    };
    if (editForm.password.trim()) {
      payload.password = editForm.password.trim();
    }
    const ok = await handleUpdate(editingUser.id, payload);
    if (ok) {
      setEditingUser(null);
    }
  };

  if (!canManageUsers) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800 flex items-center gap-3">
        <ShieldAlert className="h-5 w-5 shrink-0" />
        この画面は管理者（ADMIN）ロールのみアクセスできます。
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">ユーザー・ロール権限管理</h1>
          <p className="text-sm text-slate-500">
            ADMIN（全権限）／ MANAGER（削除可）／ SALES（閲覧・登録・編集）のロールおよび担当概要を管理
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#084887]"
        >
          <Plus className="h-4 w-4" />
          ユーザー追加
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <th className="px-4 py-3 font-medium whitespace-nowrap">社員コード</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">氏名 / メール</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">部署</th>
                <th className="px-4 py-3 font-medium">担当概要</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">ロール</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">状態</th>
                <th className="px-4 py-3 font-medium text-right whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isSelf = currentUser?.id === u.id;
                const isLastAdmin = u.role === 'ADMIN' && u.active && activeAdminCount <= 1;
                const cannotDeactivate = u.active && (isSelf || isLastAdmin);
                return (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                    {u.code}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-1.5 font-medium text-slate-900">
                      <span>{u.name}</span>
                      {isSelf && (
                        <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0b5cab]">
                          自分
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">{u.email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                    {u.department}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 max-w-md">
                    {u.responsibilitySummary ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{u.responsibilitySummary}</p>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5 text-[#0b5cab]" />
                      <select
                        value={u.role}
                        disabled={isLastAdmin}
                        title={isLastAdmin ? '最後の有効な管理者は権限変更できません' : 'ロールを変更'}
                        onChange={(e) =>
                          handleUpdate(u.id, { role: e.target.value as UserRow['role'] })
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed"
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="MANAGER">MANAGER</option>
                        <option value="SALES">SALES</option>
                      </select>
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      disabled={cannotDeactivate}
                      title={
                        isSelf
                          ? 'ログイン中の自分のアカウントは無効化できません'
                          : isLastAdmin
                          ? '最後の有効な管理者は無効化できません'
                          : u.active
                          ? 'クリックして無効化'
                          : 'クリックして有効化'
                      }
                      onClick={() => handleToggleActive(u)}
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
                        u.active
                          ? cannotDeactivate
                            ? 'bg-emerald-50 text-emerald-700/70 cursor-not-allowed'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {u.active ? '有効' : '無効'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditModal(u)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3 w-3" />
                      編集
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="新規ユーザー追加">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">氏名 *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">部署 *</label>
              <input
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                担当概要（任意）
              </label>
              <textarea
                rows={2}
                value={form.responsibilitySummary}
                onChange={(e) => setForm({ ...form, responsibilitySummary: e.target.value })}
                placeholder="例：関東エリア大手製造業・EV量産案件・新規開拓担当"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">メールアドレス *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">ロール</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="ADMIN">ADMIN（管理者）</option>
                <option value="MANAGER">MANAGER（マネージャー）</option>
                <option value="SALES">SALES（営業担当）</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">初期パスワード *</label>
              <input
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-medium text-white hover:bg-[#084887]"
            >
              追加する
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={editingUser ? `ユーザー編集（${editingUser.code}）` : 'ユーザー編集'}
      >
        <form onSubmit={handleEditSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">氏名 *</label>
              <input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">部署 *</label>
              <input
                required
                value={editForm.department}
                onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                担当概要（任意）
              </label>
              <textarea
                rows={3}
                value={editForm.responsibilitySummary}
                onChange={(e) =>
                  setEditForm({ ...editForm, responsibilitySummary: e.target.value })
                }
                placeholder="例：関東エリア大手製造業・EV量産案件・新規開拓担当"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">ロール</label>
              <select
                value={editForm.role}
                disabled={Boolean(
                  editingUser &&
                    editingUser.role === 'ADMIN' &&
                    editingUser.active &&
                    activeAdminCount <= 1
                )}
                onChange={(e) =>
                  setEditForm({ ...editForm, role: e.target.value as UserRow['role'] })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-400"
              >
                <option value="ADMIN">ADMIN（管理者）</option>
                <option value="MANAGER">MANAGER（マネージャー）</option>
                <option value="SALES">SALES（営業担当）</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                パスワード変更（空欄で維持）
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={editForm.password}
                onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                placeholder="変更する場合のみ入力"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-medium text-white hover:bg-[#084887]"
            >
              保存する
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
