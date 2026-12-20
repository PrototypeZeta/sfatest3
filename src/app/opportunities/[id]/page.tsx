'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  Briefcase,
  Plus,
  Pencil,
  Trash2,
  Paperclip,
  Target,
  Sparkles,
  Folder,
} from 'lucide-react';
import { Modal } from '@/components/Modal';
import { AttachmentPanel, AttachmentItem } from '@/components/AttachmentPanel';
import { useAuth } from '@/components/AuthContext';
import { useCurrency } from '@/components/CurrencyContext';
import {
  CURRENCIES,
  OPPORTUNITY_STAGES,
  BUSINESS_CATEGORIES,
  DEAL_TYPES,
  SALES_TYPES,
  ACTIVITY_TYPES,
  formatCurrency,
  formatDate,
  getActivityTypeLabel,
  getBusinessCategoryMeta,
  getDealTypeMeta,
  getQuoteStatusLabel,
  getSalesTypeMeta,
} from '@/lib/constants';
import { flattenFolderOptions, getFolderPathLabel } from '@/lib/folderTree';

interface CoachAdvice {
  mode: 'gemini' | 'analytics';
  diagnosis: string;
  winningPoints: string[];
  objectionHandling: Array<{ objection: string; response: string }>;
  nextBestAction: string;
}

interface OppDetail {
  id: string;
  code: string;
  name: string;
  projectId?: string | null;
  project?: {
    id: string;
    code: string;
    name: string;
    status: string;
    targetPeriod?: string | null;
    parentProjectId?: string | null;
  } | null;
  businessCategory: string;
  dealType: string;
  salesType: string;
  stage: string;
  probability: number;
  amount: number;
  currency?: string | null;
  closeDate?: string | null;
  rank: string;
  monthlyVisitTarget?: number | null;
  massProdStartMonth?: string | null;
  annualVolume?: number | null;
  competitor?: string | null;
  nextStep?: string | null;
  description?: string | null;
  account: {
    id: string;
    name: string;
    projects?: Array<{
      id: string;
      code: string;
      name: string;
      status: string;
      parentProjectId?: string | null;
    }>;
  };
  owner?: { id: string; name: string } | null;
  activities: Array<{
    id: string;
    type: string;
    subject: string;
    description?: string | null;
    activityDate: string;
    attendees?: string | null;
    owner?: { name: string } | null;
    attachments?: AttachmentItem[];
  }>;
  quotes: Array<{
    id: string;
    quoteNumber: string;
    title: string;
    status: string;
    totalAmount: number;
    currency?: string | null;
    issueDate: string;
  }>;
  attachments: AttachmentItem[];
}

export default function OpportunityDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { canDelete } = useAuth();
  const { formatJpyEquivalent } = useCurrency();
  const [opp, setOpp] = useState<OppDetail | null>(null);
  const [coach, setCoach] = useState<CoachAdvice | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    projectId: '',
    businessCategory: 'PRODUCT_SALES',
    dealType: 'SPOT',
    salesType: 'NEW_BUSINESS',
    amount: '',
    currency: 'JPY',
    probability: '',
    rank: 'B',
    monthlyVisitTarget: '',
    massProdStartMonth: '',
    annualVolume: '',
    closeDate: '',
    competitor: '',
    nextStep: '',
    description: '',
  });
  const [actForm, setActForm] = useState({
    type: 'VISIT',
    subject: '',
    description: '',
    attendees: '',
    nextActionDate: '',
  });
  const [actFiles, setActFiles] = useState<File[]>([]);
  const [isDraggingActFile, setIsDraggingActFile] = useState(false);
  const [savingAct, setSavingAct] = useState(false);

  const runCoach = async () => {
    if (!params?.id) return;
    setCoachLoading(true);
    try {
      const res = await fetch('/api/ai/opportunity-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opportunityId: params.id }),
      });
      if (res.ok) {
        setCoach(await res.json());
      }
    } finally {
      setCoachLoading(false);
    }
  };

  const loadOpp = useCallback(async () => {
    if (!params?.id) return;
    const res = await fetch(`/api/opportunities/${params.id}`);
    if (res.ok) {
      const data: OppDetail = await res.json();
      setOpp(data);
      setEditForm({
        name: data.name,
        projectId: data.projectId ?? '',
        businessCategory: data.businessCategory || 'PRODUCT_SALES',
        dealType: data.dealType || 'SPOT',
        salesType: data.salesType || 'NEW_BUSINESS',
        amount: String(data.amount),
        currency: data.currency || 'JPY',
        probability: String(data.probability),
        rank: data.rank,
        monthlyVisitTarget:
          data.monthlyVisitTarget !== null && data.monthlyVisitTarget !== undefined
            ? String(data.monthlyVisitTarget)
            : '',
        massProdStartMonth: data.massProdStartMonth ?? '',
        annualVolume:
          data.annualVolume !== null && data.annualVolume !== undefined
            ? String(data.annualVolume)
            : '',
        closeDate: data.closeDate ? new Date(data.closeDate).toISOString().slice(0, 10) : '',
        competitor: data.competitor ?? '',
        nextStep: data.nextStep ?? '',
        description: data.description ?? '',
      });
    }
  }, [params?.id]);

  useEffect(() => {
    loadOpp();
  }, [loadOpp]);

  const handleStageChange = async (newStage: string) => {
    if (!opp || opp.stage === newStage) return;
    const res = await fetch(`/api/opportunities/${opp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage: newStage }),
    });
    if (res.ok) loadOpp();
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opp) return;
    const res = await fetch(`/api/opportunities/${opp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      setEditOpen(false);
      loadOpp();
    }
  };

  const handleDelete = async () => {
    if (!opp || !confirm(`商談「${opp.name}」を削除しますか？この操作は取り消せません。`)) return;
    const res = await fetch(`/api/opportunities/${opp.id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/opportunities');
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error || '削除に失敗しました');
    }
  };

  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opp || !actForm.subject.trim()) return;
    setSavingAct(true);
    try {
      const res = await fetch('/api/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...actForm,
          accountId: opp.account.id,
          opportunityId: opp.id,
          ownerId: opp.owner?.id ?? null,
        }),
      });
      if (res.ok) {
        const createdAct = await res.json();
        for (const f of actFiles) {
          const fd = new FormData();
          fd.append('file', f);
          fd.append('accountId', opp.account.id);
          fd.append('opportunityId', opp.id);
          fd.append('activityId', createdAct.id);
          await fetch('/api/attachments', { method: 'POST', body: fd });
        }
        setActForm({
          type: 'VISIT',
          subject: '',
          description: '',
          attendees: '',
          nextActionDate: '',
        });
        setActFiles([]);
        loadOpp();
      }
    } finally {
      setSavingAct(false);
    }
  };

  if (!opp) {
    return <div className="p-8 text-center text-sm text-slate-500">読み込み中...</div>;
  }

  const currentStageIndex = OPPORTUNITY_STAGES.findIndex((s) => s.key === opp.stage);
  const catMeta = getBusinessCategoryMeta(opp.businessCategory);
  const dealMeta = getDealTypeMeta(opp.dealType);
  const salesMeta = getSalesTypeMeta(opp.salesType);

  // Calculate this month's visit/online meetings count vs monthlyVisitTarget
  const now = new Date();
  const thisMonthVisits = opp.activities.filter((a) => {
    const d = new Date(a.activityDate);
    return (
      (a.type === 'VISIT' || a.type === 'ONLINE') &&
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth()
    );
  }).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/opportunities"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          商談パイプラインに戻る
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            詳細編集
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              削除
            </button>
          )}
        </div>
      </div>

      {/* Header Highlight */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0b5cab]/10 text-[#0b5cab]">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs text-slate-400">{opp.code}</span>
                <span className={`rounded px-2 py-0.5 text-xs font-semibold ${catMeta.badgeClass}`}>
                  {catMeta.label}
                </span>
                <span className={`rounded px-2 py-0.5 text-xs font-semibold ${dealMeta.badgeClass}`}>
                  {dealMeta.label}
                </span>
                <span className={`rounded px-2 py-0.5 text-xs font-medium ${salesMeta.badgeClass}`}>
                  {salesMeta.label}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-700">
                  Rank {opp.rank}
                </span>
              </div>
              <h1 className="mt-1 text-xl font-bold text-slate-900">{opp.name}</h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm">
                <Link
                  href={`/accounts/${opp.account.id}`}
                  className="font-medium text-[#0b5cab] hover:underline"
                >
                  {opp.account.name}
                </Link>
                {opp.project && (
                  <Link
                    href={`/accounts/${opp.account.id}`}
                    className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-semibold text-[#0b5cab] hover:bg-sky-100"
                  >
                    <Folder className="h-3.5 w-3.5 shrink-0" />
                    {getFolderPathLabel(opp.projectId, opp.account.projects || []) || opp.project.name}
                  </Link>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-right">
            <div>
              <div className="text-xs text-slate-400">見込金額</div>
              <div className="mt-0.5 text-lg font-bold text-slate-900">
                {formatCurrency(opp.amount, opp.currency)}
              </div>
              {opp.currency && opp.currency !== 'JPY' && (
                <div className="text-[11px] font-medium text-slate-400">
                  {formatJpyEquivalent(opp.amount, opp.currency)}
                </div>
              )}
            </div>
            <div>
              <div className="text-xs text-slate-400">確度</div>
              <div className="mt-0.5 text-lg font-bold text-[#0b5cab]">{opp.probability}%</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">今月訪問 / 目標</div>
              <div className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-slate-800">
                <Target className="h-3.5 w-3.5 text-[#0b5cab]" />
                {thisMonthVisits} / {opp.monthlyVisitTarget ?? '—'} 回
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">完了予定日</div>
              <div className="mt-0.5 text-sm font-semibold text-slate-800">
                {formatDate(opp.closeDate)}
              </div>
            </div>
          </div>
        </div>

        {/* Salesforce Sales Path */}
        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="mb-2 text-xs font-medium text-slate-500">
            セールスパス（クリックでステージ更新）
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
            {OPPORTUNITY_STAGES.map((st, idx) => {
              const isCurrent = st.key === opp.stage;
              const isCompleted =
                currentStageIndex > idx &&
                opp.stage !== 'CLOSED_LOST' &&
                st.key !== 'CLOSED_LOST';
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => handleStageChange(st.key)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                    isCurrent
                      ? 'text-white shadow-sm'
                      : isCompleted
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                  style={isCurrent ? { backgroundColor: st.color } : undefined}
                >
                  {isCompleted && <Check className="h-3.5 w-3.5" />}
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2-Column Body */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          {/* AI Winning Coach Panel */}
          <section className="rounded-xl border border-sky-200 bg-gradient-to-br from-white to-sky-50/50 p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#0b5cab]" />
                <h2 className="text-sm font-bold text-slate-900">この案件の AI 攻略アドバイス</h2>
                {coach && (
                  <span className="rounded border border-sky-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                    {coach.mode === 'gemini' ? 'Gemini AI' : 'Smart Coach'}
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={coachLoading}
                onClick={runCoach}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#084887] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {coachLoading ? '分析中...' : coach ? '再分析する' : 'AI攻略アドバイスを生成'}
              </button>
            </div>

            {!coach ? (
              <p className="text-xs text-slate-500">
                商談履歴・見積単価・競合情報・目標訪問回数をもとに、受注確度を上げる攻略ポイントと想定反論への切り返しをAIが提案します。
              </p>
            ) : (
              <div className="space-y-3 pt-1 text-xs">
                <div className="rounded-lg bg-white p-3 border border-slate-200/80 text-slate-700 leading-relaxed">
                  <div className="font-bold text-slate-900 mb-1">現状診断</div>
                  {coach.diagnosis}
                </div>
                <div className="rounded-lg bg-white p-3 border border-slate-200/80 space-y-1.5">
                  <div className="font-bold text-slate-900">受注に向けた攻略ポイント</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {coach.winningPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg bg-white p-3 border border-slate-200/80 space-y-2">
                  <div className="font-bold text-slate-900">想定される反論と切り返し案</div>
                  {coach.objectionHandling.map((oh, i) => (
                    <div key={i} className="rounded bg-slate-50 p-2">
                      <div className="font-semibold text-rose-700">{oh.objection}</div>
                      <div className="mt-0.5 text-slate-700">→ {oh.response}</div>
                    </div>
                  ))}
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-900">
                  <span className="font-bold">今週の次の一手：</span>
                  {coach.nextBestAction}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">商談詳細情報</h2>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
              <div>
                <dt className="text-xs text-slate-400">事業・商材区分</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{catMeta.label}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">取引・収益形態</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{dealMeta.label}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">新規 / 既存区分</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{salesMeta.label}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">月間目標訪問回数</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {opp.monthlyVisitTarget ? `月 ${opp.monthlyVisitTarget} 回（今月実績: ${thisMonthVisits}回）` : '未設定'}
                </dd>
              </div>
              {opp.dealType === 'MASS_PRODUCTION' && (
                <>
                  <div>
                    <dt className="text-xs text-slate-400">量産開始年月</dt>
                    <dd className="mt-0.5 font-medium text-indigo-700">
                      {opp.massProdStartMonth || '未設定'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">年間予定数量</dt>
                    <dd className="mt-0.5 font-medium text-indigo-700">
                      {opp.annualVolume ? `${opp.annualVolume.toLocaleString()} 台/個` : '未設定'}
                    </dd>
                  </div>
                </>
              )}
              <div>
                <dt className="text-xs text-slate-400">主担当</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{opp.owner?.name ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">競合情報</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{opp.competitor ?? '—'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-400">ネクストステップ</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{opp.nextStep ?? '—'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-400">案件概要</dt>
                <dd className="mt-1 whitespace-pre-wrap text-slate-600 leading-relaxed">
                  {opp.description ?? '—'}
                </dd>
              </div>
            </dl>
          </section>

          {/* Attachments Section */}
          <AttachmentPanel
            attachments={opp.attachments || []}
            accountId={opp.account.id}
            opportunityId={opp.id}
            onChanged={loadOpp}
            title="商談資料・添付ファイル"
          />

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                関連見積り ({opp.quotes.length})
              </h2>
              <Link href="/quotes" className="text-xs font-medium text-[#0b5cab] hover:underline">
                見積り画面へ
              </Link>
            </div>
            {opp.quotes.length === 0 ? (
              <p className="text-xs text-slate-400">紐づく見積りはまだありません</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {opp.quotes.map((q) => (
                  <div key={q.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <div className="font-medium text-slate-900">{q.title}</div>
                      <div className="text-xs text-slate-400">
                        {q.quoteNumber} ・ {formatDate(q.issueDate)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                        {getQuoteStatusLabel(q.status)}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {formatCurrency(q.totalAmount, q.currency)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">商談活動をクイック記録</h2>
            <form onSubmit={handleLogActivity} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={actForm.type}
                  onChange={(e) => setActForm({ ...actForm, type: e.target.value })}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[#0b5cab] focus:outline-none"
                >
                  {ACTIVITY_TYPES.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={actForm.nextActionDate}
                  onChange={(e) => setActForm({ ...actForm, nextActionDate: e.target.value })}
                  title="次回予定日"
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[#0b5cab] focus:outline-none"
                />
              </div>
              <input
                required
                value={actForm.subject}
                onChange={(e) => setActForm({ ...actForm, subject: e.target.value })}
                placeholder="件名（例：価格条件の最終すり合わせ）"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
              <input
                value={actForm.attendees}
                onChange={(e) => setActForm({ ...actForm, attendees: e.target.value })}
                placeholder="先方面談者（任意）"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
              <textarea
                rows={3}
                value={actForm.description}
                onChange={(e) => setActForm({ ...actForm, description: e.target.value })}
                placeholder="商談内容・詳細レポート..."
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = 'copy';
                  if (!isDraggingActFile) setIsDraggingActFile(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setIsDraggingActFile(false);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingActFile(false);
                  const dropped = Array.from(e.dataTransfer.files || []);
                  if (dropped.length > 0) {
                    setActFiles((prev) => [...prev, ...dropped]);
                  }
                }}
                className={`rounded-lg border border-dashed p-2.5 transition-all ${
                  isDraggingActFile
                    ? 'border-[#0b5cab] bg-sky-50 ring-2 ring-[#0b5cab]/25'
                    : 'border-slate-300 bg-slate-50/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-[#0b5cab]">
                    <Paperclip className="h-3.5 w-3.5 text-[#0b5cab]" />
                    {isDraggingActFile
                      ? 'ここにドロップして添付'
                      : actFiles.length > 0
                      ? `${actFiles.length}件の資料を添付中（追加ドロップ可）`
                      : '資料をドロップ、またはクリックして添付'}
                    <input
                      type="file"
                      multiple
                      onChange={(e) => {
                        const selected = Array.from(e.target.files || []);
                        if (selected.length > 0) {
                          setActFiles((prev) => [...prev, ...selected]);
                        }
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                  {actFiles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActFiles([])}
                      className="text-xs text-slate-400 hover:text-rose-600"
                    >
                      クリア
                    </button>
                  )}
                </div>
                {actFiles.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {actFiles.map((f, idx) => (
                      <span
                        key={`${f.name}-${idx}`}
                        className="inline-flex items-center gap-1 rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-600"
                      >
                        <span className="max-w-[160px] truncate">{f.name}</span>
                        <button
                          type="button"
                          onClick={() => setActFiles((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="submit"
                disabled={savingAct}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0b5cab] px-3 py-2 text-sm font-medium text-white hover:bg-[#084887] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {savingAct ? '記録中...' : '活動履歴を保存'}
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              活動タイムライン ({opp.activities.length})
            </h2>
            <div className="space-y-3">
              {opp.activities.length === 0 ? (
                <p className="text-xs text-slate-400">まだ活動履歴がありません</p>
              ) : (
                opp.activities.map((a) => (
                  <div key={a.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                        {getActivityTypeLabel(a.type)}
                      </span>
                      <span>{formatDate(a.activityDate)}</span>
                    </div>
                    <div className="mt-1.5 text-sm font-medium text-slate-900">{a.subject}</div>
                    {a.attendees && (
                      <div className="mt-0.5 text-xs text-slate-500">面談者: {a.attendees}</div>
                    )}
                    {a.description && (
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                        {a.description}
                      </p>
                    )}
                    {a.attachments && a.attachments.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {a.attachments.map((att) => (
                          <a
                            key={att.id}
                            href={`/api/attachments/${att.id}/download?inline=1`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#0b5cab] hover:bg-blue-100"
                          >
                            <Paperclip className="h-3 w-3" />
                            {att.fileName}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Edit Opportunity Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="商談詳細の編集"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleEditSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">商談名 *</label>
              <input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                所属フォルダ（任意）
              </label>
              <select
                value={editForm.projectId}
                onChange={(e) => setEditForm({ ...editForm, projectId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">フォルダに入れない（取引先直下）</option>
                {flattenFolderOptions(opp.account.projects || []).map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.indentLabel}
                  </option>
                ))}
              </select>
            </div>
            {/* 3-Axis Classification */}
            <div className="sm:col-span-2 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  事業・商材区分
                </label>
                <select
                  value={editForm.businessCategory}
                  onChange={(e) => setEditForm({ ...editForm, businessCategory: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  {BUSINESS_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  取引・収益形態
                </label>
                <select
                  value={editForm.dealType}
                  onChange={(e) => setEditForm({ ...editForm, dealType: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  {DEAL_TYPES.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  新規 / 既存区分
                </label>
                <select
                  value={editForm.salesType}
                  onChange={(e) => setEditForm({ ...editForm, salesType: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  {SALES_TYPES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                月間目標訪問回数（回/月）
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={editForm.monthlyVisitTarget}
                onChange={(e) => setEditForm({ ...editForm, monthlyVisitTarget: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {editForm.dealType === 'MASS_PRODUCTION' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-indigo-700">
                    量産開始年月
                  </label>
                  <input
                    type="month"
                    value={editForm.massProdStartMonth}
                    onChange={(e) =>
                      setEditForm({ ...editForm, massProdStartMonth: e.target.value })
                    }
                    className="w-full rounded-lg border border-indigo-300 bg-indigo-50/30 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-indigo-700">
                    年間予定数量
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.annualVolume}
                    onChange={(e) => setEditForm({ ...editForm, annualVolume: e.target.value })}
                    className="w-full rounded-lg border border-indigo-300 bg-indigo-50/30 px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">見込金額 / 通貨</label>
              <div className="flex gap-1.5">
                <select
                  aria-label="通貨"
                  value={editForm.currency}
                  onChange={(e) => setEditForm({ ...editForm, currency: e.target.value })}
                  className="w-24 shrink-0 rounded-lg border border-slate-300 px-2 py-2 text-sm"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={editForm.amount}
                  onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">確度（%）</label>
              <input
                type="number"
                min={0}
                max={100}
                value={editForm.probability}
                onChange={(e) => setEditForm({ ...editForm, probability: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">ランク</label>
              <select
                value={editForm.rank}
                onChange={(e) => setEditForm({ ...editForm, rank: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
                <option value="D">D</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">完了予定日</label>
              <input
                type="date"
                value={editForm.closeDate}
                onChange={(e) => setEditForm({ ...editForm, closeDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">競合情報</label>
              <input
                value={editForm.competitor}
                onChange={(e) => setEditForm({ ...editForm, competitor: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">ネクストステップ</label>
              <input
                value={editForm.nextStep}
                onChange={(e) => setEditForm({ ...editForm, nextStep: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">案件概要</label>
              <textarea
                rows={3}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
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
