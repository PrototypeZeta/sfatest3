'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  CalendarClock,
  Sparkles,
  FileUp,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Paperclip,
  X,
  Pencil,
} from 'lucide-react';
import { Modal } from '@/components/Modal';
import { AttachmentItem } from '@/components/AttachmentPanel';
import { useAuth } from '@/components/AuthContext';
import { ACTIVITY_TYPES, formatDate, formatFileSize, getActivityTypeLabel } from '@/lib/constants';

interface Activity {
  id: string;
  type: string;
  subject: string;
  description?: string | null;
  activityDate: string;
  nextActionDate?: string | null;
  attendees?: string | null;
  companions?: string | null;
  account?: { id: string; name: string } | null;
  opportunity?: { id: string; name: string } | null;
  owner?: { id: string; name: string } | null;
  attachments?: AttachmentItem[];
}

interface OptionItem {
  id: string;
  name: string;
}

const REQUIRED_FIELD_LABELS: Record<string, string> = {
  subject: '件名',
  activityDate: '実施日',
  accountId: '取引先',
  attendees: '面談者',
  nextActionDate: '次回予定日',
};

export default function ActivitiesPage() {
  const { user, canDelete } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [accounts, setAccounts] = useState<OptionItem[]>([]);
  const [opportunities, setOpportunities] = useState<OptionItem[]>([]);
  const [users, setUsers] = useState<OptionItem[]>([]);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);

  // AI assist & attachments state
  const [aiText, setAiText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiEvaluated, setAiEvaluated] = useState(false);
  const [aiMode, setAiMode] = useState<'gemini' | 'heuristic' | null>(null);
  const [aiFilledFields, setAiFilledFields] = useState<Set<string>>(new Set());
  const [aiFileName, setAiFileName] = useState('');
  const [aiError, setAiError] = useState('');
  const [isDraggingAi, setIsDraggingAi] = useState(false);
  const [isDraggingAttach, setIsDraggingAttach] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    type: 'VISIT',
    subject: '',
    description: '',
    activityDate: new Date().toISOString().slice(0, 10),
    nextActionDate: '',
    attendees: '',
    companions: '',
    accountId: '',
    opportunityId: '',
    ownerId: '',
  });

  const loadData = useCallback(async () => {
    const params = new URLSearchParams();
    if (typeFilter !== 'ALL') params.set('type', typeFilter);
    if (search.trim()) params.set('q', search.trim());
    const [actRes, accRes, oppRes, usrRes] = await Promise.all([
      fetch(`/api/activities?${params.toString()}`),
      fetch('/api/accounts'),
      fetch('/api/opportunities'),
      fetch('/api/users'),
    ]);
    if (actRes.ok) setActivities(await actRes.json());
    if (accRes.ok) setAccounts(await accRes.json());
    if (oppRes.ok) setOpportunities(await oppRes.json());
    if (usrRes.ok) setUsers(await usrRes.json());
  }, [typeFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setForm({
      type: 'VISIT',
      subject: '',
      description: '',
      activityDate: new Date().toISOString().slice(0, 10),
      nextActionDate: '',
      attendees: '',
      companions: '',
      accountId: '',
      opportunityId: '',
      ownerId: user?.id ?? '',
    });
    setEditingActivity(null);
    setAiText('');
    setAiEvaluated(false);
    setAiMode(null);
    setAiFilledFields(new Set());
    setAiFileName('');
    setAiError('');
    setIsDraggingAi(false);
    setIsDraggingAttach(false);
    setPendingFiles([]);
  };

  const openModal = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEditModal = (act: Activity) => {
    resetForm();
    setEditingActivity(act);
    setForm({
      type: act.type || 'VISIT',
      subject: act.subject || '',
      description: act.description || '',
      activityDate: act.activityDate ? act.activityDate.slice(0, 10) : '',
      nextActionDate: act.nextActionDate ? act.nextActionDate.slice(0, 10) : '',
      attendees: act.attendees || '',
      companions: act.companions || '',
      accountId: act.account?.id || '',
      opportunityId: act.opportunity?.id || '',
      ownerId: act.owner?.id || '',
    });
    setModalOpen(true);
  };

  const applyAiResult = (data: {
    mode: 'gemini' | 'heuristic';
    fileName?: string;
    sourceText?: string;
    extracted: Record<string, string>;
    filledFields: string[];
  }) => {
    const ext = data.extracted;
    setForm((prev) => ({
      ...prev,
      type: ext.type || prev.type,
      subject: ext.subject || '',
      activityDate: ext.activityDate || '',
      nextActionDate: ext.nextActionDate || '',
      attendees: ext.attendees || '',
      companions: ext.companions || '',
      description: ext.description || '',
      accountId: ext.accountId || '',
      opportunityId: ext.opportunityId || '',
      ownerId: prev.ownerId || user?.id || '',
    }));
    setAiFilledFields(new Set(data.filledFields));
    setAiMode(data.mode);
    setAiEvaluated(true);
    setAiError('');
    if (data.fileName) setAiFileName(data.fileName);
    if (typeof data.sourceText === 'string') setAiText(data.sourceText);
  };

  const processAiFile = async (file: File) => {
    const allowedExt = /\.(docx|xlsx|xls|txt|md)$/i;
    if (!allowedExt.test(file.name)) {
      setAiError('対応形式は .docx / .xlsx / .xls / .txt / .md です（PDFや画像は下の「商談資料・添付ファイル」へドロップできます）');
      return;
    }
    setAiLoading(true);
    setAiError('');
    setAiFileName(file.name);
    setAiText('');
    try {
      // Automatically queue the uploaded document as an attachment to save alongside the activity
      setPendingFiles((prev) =>
        prev.some((f) => f.name === file.name && f.size === file.size) ? prev : [...prev, file]
      );
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/ai/extract-activity', {
        method: 'POST',
        body: fd,
      });
      if (res.ok) {
        applyAiResult(await res.json());
      } else {
        const err = await res.json().catch(() => ({}));
        setAiError(err.error || 'ファイルの読み取りに失敗しました');
      }
    } catch {
      setAiError('通信エラーが発生しました。もう一度お試しください。');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAiFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processAiFile(file);
  };

  const handleAiTextAnalyze = async (overrideText?: string) => {
    const targetText = (overrideText ?? aiText).trim();
    if (!targetText) return;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/ai/extract-activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: targetText }),
      });
      if (res.ok) {
        applyAiResult(await res.json());
      } else {
        const err = await res.json().catch(() => ({}));
        setAiError(err.error || 'テキストの解析に失敗しました');
      }
    } catch {
      setAiError('通信エラーが発生しました。もう一度お試しください。');
    } finally {
      setAiLoading(false);
    }
  };

  const updateField = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (aiFilledFields.has(key)) {
      setAiFilledFields((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const missingRequiredKeys = aiEvaluated
    ? (Object.keys(REQUIRED_FIELD_LABELS) as Array<keyof typeof form>).filter(
        (k) => !form[k] || !form[k].trim()
      )
    : [];

  const getFieldClass = (key: keyof typeof form, isRequiredField = false) => {
    const base = 'w-full rounded-lg border px-3 py-2 text-sm transition-all focus:outline-none';
    if (aiEvaluated && isRequiredField && (!form[key] || !form[key].trim())) {
      return `${base} border-rose-500 bg-rose-50/60 ring-2 ring-rose-200 focus:border-rose-600`;
    }
    if (aiFilledFields.has(key)) {
      return `${base} border-sky-300 bg-sky-50/40 focus:border-[#0b5cab]`;
    }
    return `${base} border-slate-300 bg-white focus:border-[#0b5cab]`;
  };

  const renderFieldBadge = (key: keyof typeof form, isRequiredField = false) => {
    if (aiEvaluated && isRequiredField && (!form[key] || !form[key].trim())) {
      return (
        <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
          <AlertCircle className="h-2.5 w-2.5" />
          要入力
        </span>
      );
    }
    if (aiFilledFields.has(key)) {
      return (
        <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
          <Sparkles className="h-2.5 w-2.5" />
          AI自動入力
        </span>
      );
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingActivity ? `/api/activities/${editingActivity.id}` : '/api/activities';
      const method = editingActivity ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        const saved = await res.json();
        const targetId = editingActivity ? editingActivity.id : saved.id;
        for (const f of pendingFiles) {
          const fd = new FormData();
          fd.append('file', f);
          fd.append('activityId', targetId);
          if (form.accountId) fd.append('accountId', form.accountId);
          if (form.opportunityId) fd.append('opportunityId', form.opportunityId);
          await fetch('/api/attachments', { method: 'POST', body: fd });
        }
        setModalOpen(false);
        resetForm();
        loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (act: Activity) => {
    if (!confirm(`活動履歴「${act.subject}」を削除しますか？`)) return;
    const res = await fetch(`/api/activities/${act.id}`, { method: 'DELETE' });
    if (res.ok) loadData();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">活動・商談履歴</h1>
          <p className="text-sm text-slate-500">
            議事録ドキュメントからのAI自動入力と、未入力必須項目のハイライト補助に対応
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#084887]"
          >
            <Plus className="h-4 w-4" />
            活動・商談を記録
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {[{ key: 'ALL', label: 'すべて' }, ...ACTIVITY_TYPES].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTypeFilter(t.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                typeFilter === t.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="件名・レポート・面談者で検索"
            className="w-full rounded-lg border border-slate-200 py-1.5 pl-9 pr-3 text-sm focus:border-[#0b5cab] focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-3">
        {activities.map((a) => (
          <div
            key={a.id}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-slate-300 transition-colors"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-[#0b5cab]">
                  <CalendarClock className="h-3 w-3" />
                  {getActivityTypeLabel(a.type)}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {formatDate(a.activityDate)}
                </span>
                {a.owner && <span className="text-xs text-slate-400">担当: {a.owner.name}</span>}
              </div>
              <div className="flex items-center gap-1.5">
                {a.nextActionDate && (
                  <span className="rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                    次回予定: {formatDate(a.nextActionDate)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => openEditModal(a)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0b5cab]"
                  title="編集"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => handleDelete(a)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="削除"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <h2 className="mt-2 text-base font-semibold text-slate-900">{a.subject}</h2>
            <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
              {a.account && (
                <Link href={`/accounts/${a.account.id}`} className="text-[#0b5cab] hover:underline">
                  取引先: {a.account.name}
                </Link>
              )}
              {a.opportunity && (
                <Link
                  href={`/opportunities/${a.opportunity.id}`}
                  className="text-[#0b5cab] hover:underline"
                >
                  商談: {a.opportunity.name}
                </Link>
              )}
              {a.attendees && <span>面談者: {a.attendees}</span>}
              {a.companions && <span>同行者: {a.companions}</span>}
            </div>
            {a.description && (
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 leading-relaxed">
                {a.description}
              </p>
            )}
            {a.attachments && a.attachments.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                {a.attachments.map((att) => (
                  <a
                    key={att.id}
                    href={`/api/attachments/${att.id}/download?inline=1`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-[#0b5cab] hover:bg-blue-50"
                  >
                    <Paperclip className="h-3.5 w-3.5 shrink-0" />
                    <span>{att.fileName}</span>
                    <span className="text-[10px] text-slate-400">({formatFileSize(att.size)})</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Activity Modal with AI Document Auto-Fill */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingActivity(null);
        }}
        title={
          editingActivity
            ? '活動・商談履歴を編集'
            : '活動・商談履歴を記録（AIドキュメント自動入力対応）'
        }
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-5">
          {/* AI Upload & Paste Panel (create mode only) */}
          {!editingActivity && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!aiLoading) {
                  e.dataTransfer.dropEffect = 'copy';
                  if (!isDraggingAi) setIsDraggingAi(true);
                }
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setIsDraggingAi(false);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDraggingAi(false);
                if (aiLoading) return;
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) processAiFile(dropped);
              }}
              className={`rounded-xl border-2 border-dashed p-4 space-y-3 transition-all ${
                isDraggingAi
                  ? 'border-[#0b5cab] bg-sky-100/70 ring-2 ring-[#0b5cab]/30'
                  : 'border-sky-200 bg-sky-50/50'
              }`}
            >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 text-[#0b5cab]" />
                {isDraggingAi ? 'ここにドロップしてAI自動入力' : '商談ドキュメントから自動入力'}
                {aiMode && (
                  <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 border border-slate-200">
                    {aiMode === 'gemini' ? 'Gemini AI' : 'Smart Parser'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-white border border-sky-300 px-3 py-1.5 text-xs font-semibold text-[#0b5cab] hover:bg-sky-50">
                  <FileUp className="h-3.5 w-3.5" />
                  {aiLoading && aiFileName
                    ? `${aiFileName} を解析中...`
                    : aiFileName
                    ? `読込済: ${aiFileName}`
                    : 'ファイル選択 (.docx / .xlsx / .txt)'}
                  <input
                    type="file"
                    accept=".docx,.xlsx,.xls,.txt,.md"
                    onChange={handleAiFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  {aiFileName
                    ? `読み取った内容（${aiFileName}）— 編集して「AI自動入力」で再解析できます`
                    : 'Word (.docx) / Excel (.xlsx) / テキストをこの枠へドラッグ＆ドロップするか、直接貼り付けてください'}
                </span>
                {(aiText || aiFileName) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAiText('');
                      setAiFileName('');
                      setAiError('');
                    }}
                    className="text-slate-400 hover:text-slate-700"
                  >
                    クリア
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <textarea
                  rows={4}
                  value={aiText}
                  onChange={(e) => setAiText(e.target.value)}
                  placeholder={
                    aiLoading
                      ? 'ファイルを読み取ってAI解析中です...'
                      : 'ここに議事録・商談メモを貼り付けるか、右上のボタンから Word(.docx) / Excel(.xlsx) / テキストファイルを選択してください'
                  }
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#0b5cab] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={aiLoading || !aiText.trim()}
                  onClick={() => handleAiTextAnalyze()}
                  className="shrink-0 rounded-lg bg-[#0b5cab] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#084887] disabled:opacity-40"
                >
                  {aiLoading ? '解析中...' : 'AI自動入力'}
                </button>
              </div>
            </div>

            {aiError && (
              <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{aiError}</span>
              </div>
            )}

            {/* AI Evaluation Banner: Highlight Missing Required Fields */}
            {aiEvaluated && (
              <div
                className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                  missingRequiredKeys.length > 0
                    ? 'border-rose-300 bg-rose-50 text-rose-800'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                }`}
              >
                {missingRequiredKeys.length > 0 ? (
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <div>
                      <div className="font-semibold">
                        自動入力完了！あと {missingRequiredKeys.length} 件の必須項目を入力してください
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {missingRequiredKeys.map((k) => (
                          <span
                            key={k}
                            className="rounded bg-rose-100 px-2 py-0.5 font-semibold text-rose-700"
                          >
                            {REQUIRED_FIELD_LABELS[k]}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    すべての必須項目が揃いました！内容を確認して保存できます。
                  </div>
                )}
              </div>
            )}
          </div>
          )}

          {/* Activity Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                  活動種別
                  {renderFieldBadge('type')}
                </label>
                <select
                  value={form.type}
                  onChange={(e) => updateField('type', e.target.value)}
                  className={getFieldClass('type')}
                >
                  {ACTIVITY_TYPES.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                  実施日 *
                  {renderFieldBadge('activityDate', true)}
                </label>
                <input
                  type="date"
                  required
                  value={form.activityDate}
                  onChange={(e) => updateField('activityDate', e.target.value)}
                  className={getFieldClass('activityDate', true)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                  件名 *
                  {renderFieldBadge('subject', true)}
                </label>
                <input
                  required
                  value={form.subject}
                  onChange={(e) => updateField('subject', e.target.value)}
                  className={getFieldClass('subject', true)}
                />
              </div>
              <div>
                <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                  取引先 *
                  {renderFieldBadge('accountId', true)}
                </label>
                <select
                  required
                  value={form.accountId}
                  onChange={(e) => updateField('accountId', e.target.value)}
                  className={getFieldClass('accountId', true)}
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
                <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                  関連商談
                  {renderFieldBadge('opportunityId')}
                </label>
                <select
                  value={form.opportunityId}
                  onChange={(e) => updateField('opportunityId', e.target.value)}
                  className={getFieldClass('opportunityId')}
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
                <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                  面談者{!editingActivity ? ' *' : ''}
                  {renderFieldBadge('attendees', !editingActivity)}
                </label>
                <input
                  required={!editingActivity}
                  value={form.attendees}
                  onChange={(e) => updateField('attendees', e.target.value)}
                  className={getFieldClass('attendees', !editingActivity)}
                />
              </div>
              <div>
                <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                  同行者
                  {renderFieldBadge('companions')}
                </label>
                <input
                  value={form.companions}
                  onChange={(e) => updateField('companions', e.target.value)}
                  className={getFieldClass('companions')}
                />
              </div>
              <div>
                <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                  担当者
                </label>
                <select
                  value={form.ownerId}
                  onChange={(e) => updateField('ownerId', e.target.value)}
                  className={getFieldClass('ownerId')}
                >
                  <option value="">未選択</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                  次回予定日{!editingActivity ? ' *' : ''}
                  {renderFieldBadge('nextActionDate', !editingActivity)}
                </label>
                <input
                  type="date"
                  required={!editingActivity}
                  value={form.nextActionDate}
                  onChange={(e) => updateField('nextActionDate', e.target.value)}
                  className={getFieldClass('nextActionDate', !editingActivity)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                  詳細レポート
                  {renderFieldBadge('description')}
                </label>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  className={getFieldClass('description')}
                />
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = 'copy';
                  if (!isDraggingAttach) setIsDraggingAttach(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setIsDraggingAttach(false);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingAttach(false);
                  const files = Array.from(e.dataTransfer.files || []);
                  if (files.length > 0) {
                    setPendingFiles((prev) => [...prev, ...files]);
                  }
                }}
                className={`sm:col-span-2 space-y-2 rounded-lg border-2 border-dashed p-3 transition-all ${
                  isDraggingAttach
                    ? 'border-[#0b5cab] bg-sky-50 ring-2 ring-[#0b5cab]/25'
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Paperclip className="h-3.5 w-3.5 text-[#0b5cab]" />
                    {isDraggingAttach
                      ? 'ここにドロップして添付に追加'
                      : `${editingActivity ? '追加添付ファイル' : '商談資料・添付ファイル'} (${pendingFiles.length})`}
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <Plus className="h-3.5 w-3.5" />
                    ファイルを追加
                    <input
                      type="file"
                      multiple
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        if (files.length > 0) {
                          setPendingFiles((prev) => [...prev, ...files]);
                        }
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                {pendingFiles.length === 0 ? (
                  <p className="text-[11px] text-slate-400">
                    PDF・PowerPoint・Excel・Word・画像などをここにドラッグ＆ドロップ、または「ファイルを追加」から複数添付できます
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {pendingFiles.map((f, idx) => (
                      <span
                        key={`${f.name}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                      >
                        <Paperclip className="h-3 w-3 text-slate-400" />
                        <span className="max-w-[200px] truncate">{f.name}</span>
                        <span className="text-[10px] text-slate-400">({formatFileSize(f.size)})</span>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingActivity(null);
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
                {saving ? '保存中...' : editingActivity ? '更新する' : '保存する'}
              </button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
