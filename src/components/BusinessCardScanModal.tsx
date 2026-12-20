'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Camera,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Building2,
  UserPlus,
  Loader2,
} from 'lucide-react';
import { Modal } from '@/components/Modal';

interface BusinessCardScanModalProps {
  open: boolean;
  onClose: () => void;
  defaultMode?: 'ACCOUNT_CONTACT' | 'LEAD';
  onRegistered?: (result: {
    registerMode: 'ACCOUNT_CONTACT' | 'LEAD';
    accountId?: string;
    contactId?: string;
    leadId?: string;
  }) => void;
}

interface AccountOption {
  id: string;
  code: string;
  name: string;
}

export function BusinessCardScanModal({
  open,
  onClose,
  defaultMode = 'ACCOUNT_CONTACT',
  onRegistered,
}: BusinessCardScanModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanMode, setScanMode] = useState<'gemini' | 'demo' | 'manual' | null>(null);
  const [registerMode, setRegisterMode] = useState<'ACCOUNT_CONTACT' | 'LEAD'>(defaultMode);
  const [existingAccountId, setExistingAccountId] = useState<string>('');
  const [matchedAccount, setMatchedAccount] = useState<AccountOption | null>(null);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [attachCardImage, setAttachCardImage] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    companyName: '',
    companyNameEn: '',
    industry: '',
    website: '',
    companyPhone: '',
    address: '',
    lastName: '',
    firstName: '',
    department: '',
    title: '',
    email: '',
    phone: '',
    mobile: '',
    isKeyPerson: false,
  });

  useEffect(() => {
    setRegisterMode(defaultMode);
  }, [defaultMode, open]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const resetAll = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setScanMode(null);
    setExistingAccountId('');
    setMatchedAccount(null);
    setIsDragging(false);
    setErrorMsg('');
    setForm({
      companyName: '',
      companyNameEn: '',
      industry: '',
      website: '',
      companyPhone: '',
      address: '',
      lastName: '',
      firstName: '',
      department: '',
      title: '',
      email: '',
      phone: '',
      mobile: '',
      isKeyPerson: false,
    });
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleFileSelect = async (selectedFile: File | null) => {
    if (!selectedFile) return;
    if (selectedFile.type && !selectedFile.type.startsWith('image/')) {
      setErrorMsg('名刺スキャンは画像ファイル（JPG / PNG / WebP 等）のみ対応しています');
      return;
    }
    setErrorMsg('');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selectedFile);
    setPreviewUrl(URL.createObjectURL(selectedFile));
    setScanning(true);

    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      const res = await fetch('/api/ai/scan-business-card', {
        method: 'POST',
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || '名刺画像の解析に失敗しました');
        return;
      }
      const data = await res.json();
      setScanMode(data.mode);
      setAccounts(data.accounts || []);
      setMatchedAccount(data.matchedAccount || null);
      setExistingAccountId(data.matchedAccount?.id || '');
      if (data.extracted) {
        setForm({
          companyName: data.extracted.companyName || '',
          companyNameEn: data.extracted.companyNameEn || '',
          industry: data.extracted.industry || '',
          website: data.extracted.website || '',
          companyPhone: data.extracted.companyPhone || '',
          address: data.extracted.address || '',
          lastName: data.extracted.lastName || '',
          firstName: data.extracted.firstName || '',
          department: data.extracted.department || '',
          title: data.extracted.title || '',
          email: data.extracted.email || '',
          phone: data.extracted.phone || '',
          mobile: data.extracted.mobile || '',
          isKeyPerson: Boolean(data.extracted.isKeyPerson),
        });
      }
    } catch {
      setErrorMsg('通信エラーが発生しました');
    } finally {
      setScanning(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName.trim() || !form.lastName.trim()) {
      setErrorMsg('会社名と担当者（姓）を入力してください');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const fd = new FormData();
      fd.append(
        'payload',
        JSON.stringify({
          ...form,
          registerMode,
          existingAccountId: registerMode === 'ACCOUNT_CONTACT' ? existingAccountId : '',
          attachCardImage,
        })
      );
      if (file) {
        fd.append('file', file);
      }
      const res = await fetch('/api/ai/register-business-card', {
        method: 'POST',
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || '登録に失敗しました');
        return;
      }
      const result = await res.json();
      resetAll();
      onClose();
      onRegistered?.(result);
    } finally {
      setSaving(false);
    }
  };

  const missingCompany = !form.companyName.trim();
  const missingLastName = !form.lastName.trim();

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="名刺スキャン AI自動登録"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Upload / Camera Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!scanning) {
              e.dataTransfer.dropEffect = 'copy';
              if (!isDragging) setIsDragging(true);
            }
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsDragging(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
            if (scanning) return;
            const dropped = e.dataTransfer.files?.[0] || null;
            if (dropped) handleFileSelect(dropped);
          }}
          className={`rounded-xl border-2 border-dashed p-4 transition-all ${
            isDragging
              ? 'border-[#0b5cab] bg-sky-100/70 ring-2 ring-[#0b5cab]/30'
              : 'border-sky-200 bg-sky-50/40'
          }`}
        >
          <div className="flex flex-col sm:flex-row items-center gap-4">
            {previewUrl ? (
              <div className="relative w-full sm:w-52 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="名刺プレビュー"
                  className="h-32 w-full object-contain bg-slate-50"
                />
              </div>
            ) : (
              <div className="flex h-24 w-full sm:w-44 shrink-0 flex-col items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-400">
                <Camera className="h-7 w-7 text-[#0b5cab]" />
                <span className="mt-1 text-[11px]">
                  {isDragging ? 'ここにドロップ' : '名刺画像をドロップ'}
                </span>
              </div>
            )}

            <div className="flex-1 space-y-2 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0b5cab] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#084887]">
                  <Upload className="h-3.5 w-3.5" />
                  名刺画像を選択
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleFileSelect(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs font-semibold text-[#0b5cab] hover:bg-sky-50">
                  <Camera className="h-3.5 w-3.5" />
                  カメラで撮影
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      handleFileSelect(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <p className="text-xs text-slate-500">
                {isDragging ? (
                  <span className="font-semibold text-[#0b5cab]">
                    ここに名刺画像をドロップしてAI読み取りを開始
                  </span>
                ) : (
                  <>
                    名刺画像をこの枠へドラッグ＆ドロップ（JPG / PNG / WebP対応）、またはカメラ撮影・
                    <Link
                      href="/samples"
                      onClick={handleClose}
                      className="text-[#0b5cab] underline mx-0.5"
                    >
                      サンプル名刺画像
                    </Link>
                    から自動読み取りします。
                  </>
                )}
              </p>

              {scanning && (
                <div className="inline-flex items-center gap-1.5 rounded-md bg-sky-100 px-2.5 py-1 text-xs font-semibold text-[#0b5cab]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  AIが名刺を読み取っています...
                </div>
              )}

              {!scanning && scanMode && (
                <div className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-800">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  {scanMode === 'gemini'
                    ? 'Gemini Vision AIで読み取り完了'
                    : scanMode === 'demo'
                    ? 'サンプル名刺データを自動抽出しました'
                    : '画像を読み込みました（GEMINI_API_KEY未設定のため手動入力モード）'}
                </div>
              )}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </div>
        )}

        {/* Target Mode Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">登録先：</span>
          <button
            type="button"
            onClick={() => setRegisterMode('ACCOUNT_CONTACT')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              registerMode === 'ACCOUNT_CONTACT'
                ? 'bg-[#0b5cab] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            取引先 ＋ 取引先責任者（顧客担当者）
          </button>
          <button
            type="button"
            onClick={() => setRegisterMode('LEAD')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              registerMode === 'LEAD'
                ? 'bg-[#0b5cab] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            リード（見込顧客）として登録
          </button>
        </div>

        {/* Duplicate Account Detection Banner */}
        {registerMode === 'ACCOUNT_CONTACT' && accounts.length > 0 && (
          <div
            className={`rounded-lg border p-3 text-xs space-y-2 ${
              matchedAccount
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            {matchedAccount ? (
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                既存の取引先「{matchedAccount.name}」と一致しました（重複作成を防ぎ、担当者を追加します）
              </div>
            ) : (
              <div className="font-semibold">
                新規取引先として登録します（既存の取引先に紐づける場合は下から選択）
              </div>
            )}
            <select
              value={existingAccountId}
              onChange={(e) => setExistingAccountId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">＋ 新規取引先を作成して担当者を登録</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  既存取引先に追加：{a.name} ({a.code})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Extracted Fields Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2 text-xs font-bold text-slate-700 border-b border-slate-100 pb-1">
              会社情報（取引先）
            </div>
            <div>
              <label className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700">
                <span>会社名 *</span>
                {missingCompany && scanMode && (
                  <span className="text-[10px] font-bold text-rose-600">要入力</span>
                )}
              </label>
              <input
                required
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="例: 株式会社〇〇"
                className={`w-full rounded-lg border px-3 py-1.5 text-sm focus:outline-none ${
                  missingCompany && scanMode
                    ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                    : 'border-slate-300 focus:border-[#0b5cab]'
                }`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">英語表記</label>
              <input
                value={form.companyNameEn}
                onChange={(e) => setForm({ ...form, companyNameEn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">業種</label>
              <input
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">代表電話</label>
              <input
                value={form.companyPhone}
                onChange={(e) => setForm({ ...form, companyPhone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">所在地</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Webサイト</label>
              <input
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 mt-1 text-xs font-bold text-slate-700 border-b border-slate-100 pb-1">
              個人情報（取引先責任者 / 顧客担当者）
            </div>
            <div>
              <label className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700">
                <span>姓 *</span>
                {missingLastName && scanMode && (
                  <span className="text-[10px] font-bold text-rose-600">要入力</span>
                )}
              </label>
              <input
                required
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className={`w-full rounded-lg border px-3 py-1.5 text-sm focus:outline-none ${
                  missingLastName && scanMode
                    ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                    : 'border-slate-300 focus:border-[#0b5cab]'
                }`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">名</label>
              <input
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">部署</label>
              <input
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">役職</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">メールアドレス</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">直通電話 / 携帯</label>
              <input
                value={form.phone || form.mobile}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.isKeyPerson}
                  onChange={(e) => setForm({ ...form, isKeyPerson: e.target.checked })}
                  className="rounded border-slate-300"
                />
                キーマン（決裁関与者）として登録
              </label>
              {registerMode === 'ACCOUNT_CONTACT' && file && (
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={attachCardImage}
                    onChange={(e) => setAttachCardImage(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  名刺画像を取引先に添付保存
                </label>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                キャンセル
              </button>
              <button
                type="submit"
                disabled={saving || scanning}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-semibold text-white hover:bg-[#084887] disabled:opacity-50"
              >
                {saving ? '登録中...' : registerMode === 'LEAD' ? 'リードとして登録' : '取引先・担当者を登録'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
