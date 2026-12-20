'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  LayoutGrid,
  List,
  Search,
  Download,
  Building2,
  Calendar,
  Paperclip,
  Target,
  Folder,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  GripVertical,
} from 'lucide-react';
import { Modal } from '@/components/Modal';
import { useCurrency } from '@/components/CurrencyContext';
import {
  CURRENCIES,
  OPPORTUNITY_STAGES,
  BUSINESS_CATEGORIES,
  DEAL_TYPES,
  SALES_TYPES,
  formatCurrency,
  formatDate,
  getBusinessCategoryMeta,
  getDealTypeMeta,
  getProjectStatusMeta,
  getSalesTypeMeta,
  getStageMeta,
} from '@/lib/constants';
import {
  buildFolderTree,
  flattenFolderOptions,
  getFolderPathLabel,
  FolderTreeNode,
} from '@/lib/folderTree';

interface Opportunity {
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
  account: { id: string; name: string; currency?: string | null };
  owner?: { id: string; name: string } | null;
  _count?: { activities: number; quotes: number; attachments: number };
}

interface OptionItem {
  id: string;
  name: string;
  currency?: string | null;
}

interface ProjectOption {
  id: string;
  code: string;
  name: string;
  status: string;
  targetPeriod?: string | null;
  accountId: string;
  parentProjectId?: string | null;
  account: { id: string; name: string };
}

export default function OpportunitiesPage() {
  const { toJpy, formatJpyEquivalent } = useCurrency();
  const [opps, setOpps] = useState<Opportunity[]>([]);
  const [accounts, setAccounts] = useState<OptionItem[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [users, setUsers] = useState<OptionItem[]>([]);
  const [viewMode, setViewMode] = useState<'kanban' | 'projects' | 'list'>('kanban');
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [dealTypeFilter, setDealTypeFilter] = useState('ALL');
  const [salesTypeFilter, setSalesTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [draggingFolderOpp, setDraggingFolderOpp] = useState<{
    id: string;
    accountId: string;
    currentFolderId: string | null;
  } | null>(null);
  const [dragOverFolderTarget, setDragOverFolderTarget] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    accountId: '',
    projectId: '',
    ownerId: '',
    businessCategory: 'PRODUCT_SALES',
    dealType: 'SPOT',
    salesType: 'NEW_BUSINESS',
    stage: 'QUALIFICATION',
    amount: '',
    currency: 'JPY',
    closeDate: '',
    rank: 'B',
    monthlyVisitTarget: '',
    massProdStartMonth: '',
    annualVolume: '',
    competitor: '',
    nextStep: '',
    description: '',
  });

  const loadData = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (categoryFilter !== 'ALL') params.set('businessCategory', categoryFilter);
    if (dealTypeFilter !== 'ALL') params.set('dealType', dealTypeFilter);
    if (salesTypeFilter !== 'ALL') params.set('salesType', salesTypeFilter);
    const [oppRes, accRes, prjRes, usrRes] = await Promise.all([
      fetch(`/api/opportunities?${params.toString()}`),
      fetch('/api/accounts'),
      fetch('/api/projects'),
      fetch('/api/users'),
    ]);
    if (oppRes.ok) setOpps(await oppRes.json());
    if (accRes.ok) setAccounts(await accRes.json());
    if (prjRes.ok) setProjects(await prjRes.json());
    if (usrRes.ok) setUsers(await usrRes.json());
  }, [search, categoryFilter, dealTypeFilter, salesTypeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/opportunities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({
        name: '',
        accountId: '',
        projectId: '',
        ownerId: '',
        businessCategory: 'PRODUCT_SALES',
        dealType: 'SPOT',
        salesType: 'NEW_BUSINESS',
        stage: 'QUALIFICATION',
        amount: '',
        currency: 'JPY',
        closeDate: '',
        rank: 'B',
        monthlyVisitTarget: '',
        massProdStartMonth: '',
        annualVolume: '',
        competitor: '',
        nextStep: '',
        description: '',
      });
      loadData();
    }
  };

  const handleStageDrop = async (targetStage: string) => {
    if (!draggingId) return;
    const targetOpp = opps.find((o) => o.id === draggingId);
    setDraggingId(null);
    if (!targetOpp || targetOpp.stage === targetStage) return;

    const stageMeta = getStageMeta(targetStage);
    setOpps((prev) =>
      prev.map((o) =>
        o.id === targetOpp.id
          ? { ...o, stage: targetStage, probability: stageMeta.probability }
          : o
      )
    );

    await fetch(`/api/opportunities/${targetOpp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage: targetStage }),
    });
  };

  const handleExportCsv = () => {
    const headers = [
      '商談番号',
      '商談名',
      '案件フォルダ',
      '事業・商材区分',
      '取引形態',
      '新規・既存区分',
      '取引先',
      'ステージ',
      '確度(%)',
      '見込金額',
      '通貨',
      '円換算額(JPY)',
      '月間目標訪問回数',
      '量産開始年月',
      '完了予定日',
      '担当',
    ];
    const rows = opps.map((o) => {
      const folderPath = getFolderPathLabel(o.projectId, projects) || o.project?.name || '';
      return [
        o.code,
        `"${o.name.replace(/"/g, '""')}"`,
        `"${folderPath.replace(/"/g, '""')}"`,
        getBusinessCategoryMeta(o.businessCategory).label,
        getDealTypeMeta(o.dealType).label,
        getSalesTypeMeta(o.salesType).label,
        `"${o.account.name.replace(/"/g, '""')}"`,
        getStageMeta(o.stage).label,
        o.probability,
        o.amount,
        o.currency || 'JPY',
        toJpy(o.amount, o.currency),
        o.monthlyVisitTarget ?? '',
        o.massProdStartMonth ?? '',
        formatDate(o.closeDate),
        o.owner?.name ?? '',
      ];
    });
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `opportunities_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasActiveFilters =
    categoryFilter !== 'ALL' || dealTypeFilter !== 'ALL' || salesTypeFilter !== 'ALL' || search.trim() !== '';

  const accountFolderOptionsForForm = form.accountId
    ? flattenFolderOptions(projects.filter((p) => p.accountId === form.accountId))
    : [];

  const toggleFolder = (folderId: string) => {
    setCollapsedFolders((prev) => ({ ...prev, [folderId]: !prev[folderId] }));
  };

  // Group visible opps by Account -> multi-level Folder Tree + root-level deals
  const accountSections = (() => {
    const map = new Map<
      string,
      { account: { id: string; name: string }; opps: Opportunity[] }
    >();
    for (const o of opps) {
      const entry = map.get(o.account.id) ?? { account: o.account, opps: [] };
      entry.opps.push(o);
      map.set(o.account.id, entry);
    }

    const pruneEmptyNodes = (
      nodes: Array<FolderTreeNode<ProjectOption, Opportunity>>
    ): Array<FolderTreeNode<ProjectOption, Opportunity>> =>
      nodes
        .filter((n) => n.totalDealCount > 0)
        .map((n) => ({ ...n, children: pruneEmptyNodes(n.children) }));

    return Array.from(map.values())
      .map(({ account, opps: accOpps }) => {
        const accFolders = projects.filter((p) => p.accountId === account.id);
        const accFolderIds = new Set(accFolders.map((f) => f.id));
        const tree = pruneEmptyNodes(
          buildFolderTree(accFolders, accOpps, (o) => toJpy(o.amount, o.currency))
        );
        const rootOpps = accOpps.filter((o) => !o.projectId || !accFolderIds.has(o.projectId));
        const totalAmount = accOpps.reduce((s, o) => s + toJpy(o.amount, o.currency), 0);
        const weightedAmount = accOpps.reduce(
          (s, o) =>
            s + (o.stage === 'CLOSED_LOST' ? 0 : (toJpy(o.amount, o.currency) * o.probability) / 100),
          0
        );
        return {
          account,
          tree,
          rootOpps,
          totalDeals: accOpps.length,
          totalAmount,
          weightedAmount,
        };
      })
      .sort((a, b) => b.totalAmount - a.totalAmount);
  })();

  const handleFolderOppDrop = async (targetAccountId: string, targetFolderId: string | null) => {
    const dragged = draggingFolderOpp;
    setDraggingFolderOpp(null);
    setDragOverFolderTarget(null);
    if (!dragged) return;
    if (dragged.accountId !== targetAccountId) return;
    if (dragged.currentFolderId === targetFolderId) return;

    const targetFolderObj = targetFolderId
      ? projects.find((p) => p.id === targetFolderId) ?? null
      : null;

    if (targetFolderId) {
      setCollapsedFolders((prev) => (prev[targetFolderId] ? { ...prev, [targetFolderId]: false } : prev));
    }

    setOpps((prev) =>
      prev.map((o) =>
        o.id === dragged.id
          ? {
              ...o,
              projectId: targetFolderId,
              project: targetFolderObj
                ? {
                    id: targetFolderObj.id,
                    code: targetFolderObj.code,
                    name: targetFolderObj.name,
                    status: targetFolderObj.status,
                    targetPeriod: targetFolderObj.targetPeriod,
                    parentProjectId: targetFolderObj.parentProjectId,
                  }
                : null,
            }
          : o
      )
    );

    await fetch(`/api/opportunities/${dragged.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: targetFolderId }),
    });
    loadData();
  };

  const renderFolderDealRow = (opp: Opportunity) => {
    const st = getStageMeta(opp.stage);
    const cat = getBusinessCategoryMeta(opp.businessCategory);
    const dt = getDealTypeMeta(opp.dealType);
    const sales = getSalesTypeMeta(opp.salesType);
    const isDraggingThis = draggingFolderOpp?.id === opp.id;
    const jpyHint = formatJpyEquivalent(opp.amount, opp.currency);
    return (
      <div
        key={opp.id}
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', opp.id);
          setDraggingFolderOpp({
            id: opp.id,
            accountId: opp.account.id,
            currentFolderId: opp.projectId ?? null,
          });
        }}
        onDragEnd={() => {
          setDraggingFolderOpp(null);
          setDragOverFolderTarget(null);
        }}
        className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 hover:bg-slate-50/70 cursor-grab active:cursor-grabbing transition-all ${
          isDraggingThis ? 'opacity-40 bg-sky-50/40' : ''
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripVertical className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${cat.badgeClass}`}>
                {cat.shortLabel}
              </span>
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${dt.badgeClass}`}>
                {dt.label}
              </span>
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${sales.badgeClass}`}>
                {sales.label}
              </span>
              <Link
                href={`/opportunities/${opp.id}`}
                draggable={false}
                className="text-sm font-semibold text-slate-900 hover:text-[#0b5cab]"
              >
                {opp.name}
              </Link>
            </div>
            <div className="mt-0.5 text-xs text-slate-400">
              {opp.code} ・ 完了予定 {formatDate(opp.closeDate)}
              {opp.owner ? ` ・ 担当: ${opp.owner.name}` : ''}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
            style={{ backgroundColor: st.color }}
          >
            {st.label} ({opp.probability}%)
          </span>
          <div className="text-right">
            <div className="font-bold text-slate-900 tabular-nums">
              {formatCurrency(opp.amount, opp.currency)}
            </div>
            {jpyHint && <div className="text-[10px] text-slate-400 tabular-nums">{jpyHint}</div>}
          </div>
        </div>
      </div>
    );
  };

  const renderFolderTreeNode = (
    node: FolderTreeNode<ProjectOption, Opportunity>
  ): React.ReactNode => {
    const { folder, depth, directOpportunities, children, totalAmount, weightedAmount, totalDealCount } =
      node;
    const isCollapsed = !!collapsedFolders[folder.id];
    const pStatus = getProjectStatusMeta(folder.status);
    const canDropHere =
      !!draggingFolderOpp &&
      draggingFolderOpp.accountId === folder.accountId &&
      draggingFolderOpp.currentFolderId !== folder.id;
    const isOverHere = dragOverFolderTarget === folder.id && canDropHere;

    return (
      <div
        key={folder.id}
        onDragOver={(e) => {
          if (!canDropHere) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverFolderTarget !== folder.id) {
            setDragOverFolderTarget(folder.id);
          }
        }}
        onDragLeave={(e) => {
          e.stopPropagation();
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            if (dragOverFolderTarget === folder.id) {
              setDragOverFolderTarget(null);
            }
          }
        }}
        onDrop={(e) => {
          if (!canDropHere) return;
          e.preventDefault();
          e.stopPropagation();
          handleFolderOppDrop(folder.accountId, folder.id);
        }}
        className={`rounded-lg border overflow-hidden transition-all ${
          isOverHere
            ? 'border-[#0b5cab] ring-2 ring-[#0b5cab]/50 bg-sky-50/70'
            : depth === 0
            ? 'border-sky-200/80 bg-white'
            : 'border-slate-200 bg-white'
        } ${depth > 0 ? 'mt-2 ml-4 sm:ml-6' : ''}`}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 ${
            isOverHere ? 'bg-sky-100/80' : depth === 0 ? 'bg-sky-50/50' : 'bg-slate-50/80'
          } ${!isCollapsed ? 'border-b border-slate-100' : ''}`}
        >
          <button
            type="button"
            onClick={() => toggleFolder(folder.id)}
            className="flex items-center gap-2 text-left min-w-0 flex-1"
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
            )}
            {isCollapsed ? (
              <Folder className="h-4 w-4 shrink-0 text-[#0b5cab]" />
            ) : (
              <FolderOpen className="h-4 w-4 shrink-0 text-[#0b5cab]" />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-bold text-slate-900 truncate">{folder.name}</span>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${pStatus.badgeClass}`}>
                  {pStatus.label}
                </span>
                {folder.targetPeriod && (
                  <span className="text-[11px] text-slate-500">期間: {folder.targetPeriod}</span>
                )}
                {isOverHere && (
                  <span className="rounded-full bg-[#0b5cab] px-2 py-0.5 text-[10px] font-semibold text-white">
                    ここにドロップして移動
                  </span>
                )}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-4 text-right shrink-0">
            <div>
              <div className="text-[10px] text-slate-400">加重見込</div>
              <div className="text-xs font-semibold text-[#0b5cab] tabular-nums">
                {formatCurrency(weightedAmount)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">フォルダ計 ({totalDealCount}件)</div>
              <div className="text-sm font-bold text-slate-900 tabular-nums">
                {formatCurrency(totalAmount)}
              </div>
            </div>
          </div>
        </div>

        {!isCollapsed && (
          <div>
            {directOpportunities.length > 0 && (
              <div className="divide-y divide-slate-100">
                {directOpportunities.map((opp) => renderFolderDealRow(opp))}
              </div>
            )}
            {children.length > 0 && (
              <div className="space-y-2 p-2.5 pt-1 bg-slate-50/30">
                {children.map((child) => renderFolderTreeNode(child))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">商談パイプライン</h1>
          <p className="text-sm text-slate-500">
            多階層フォルダ整理・事業区分（製販/サービス等）× 取引形態 × 新規/既存の3軸とステージ進捗を一元管理
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            CSV出力
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#084887]"
          >
            <Plus className="h-4 w-4" />
            新規商談登録
          </button>
        </div>
      </div>

      {/* Controls & 3-Axis Filters */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'kanban'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                カンバン
              </button>
              <button
                type="button"
                onClick={() => setViewMode('projects')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'projects'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Folder className="h-3.5 w-3.5" />
                フォルダ別
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                一覧
              </button>
            </div>

            <select
              value={dealTypeFilter}
              onChange={(e) => setDealTypeFilter(e.target.value)}
              aria-label="取引形態で絞り込み"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0b5cab] focus:outline-none"
            >
              <option value="ALL">取引形態: すべて</option>
              {DEAL_TYPES.map((dt) => (
                <option key={dt.key} value={dt.key}>
                  {dt.label}
                </option>
              ))}
            </select>

            <select
              value={salesTypeFilter}
              onChange={(e) => setSalesTypeFilter(e.target.value)}
              aria-label="新規・既存で絞り込み"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0b5cab] focus:outline-none"
            >
              <option value="ALL">新規/既存: すべて</option>
              {SALES_TYPES.map((st) => (
                <option key={st.key} value={st.key}>
                  {st.label}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('ALL');
                  setDealTypeFilter('ALL');
                  setSalesTypeFilter('ALL');
                  setSearch('');
                }}
                className="text-xs font-medium text-slate-500 hover:text-[#0b5cab]"
              >
                条件クリア
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="商談名・フォルダ・取引先"
              className="w-full rounded-lg border border-slate-200 py-1.5 pl-9 pr-3 text-sm focus:border-[#0b5cab] focus:outline-none"
            />
          </div>
        </div>

        {/* Axis 1: Business Category Quick Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
          <span className="mr-1 text-[11px] font-semibold text-slate-400">事業区分:</span>
          {[{ key: 'ALL', shortLabel: 'すべて' }, ...BUSINESS_CATEGORIES].map((cat) => (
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

      {/* Kanban / Folder Tree / Table Views */}
      {viewMode === 'kanban' ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {OPPORTUNITY_STAGES.map((stage) => {
            const items = opps.filter((o) => o.stage === stage.key);
            const total = items.reduce((sum, o) => sum + toJpy(o.amount, o.currency), 0);
            return (
              <div
                key={stage.key}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleStageDrop(stage.key)}
                className="flex w-72 shrink-0 flex-col rounded-xl border border-slate-200 bg-slate-100/70 p-3"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: stage.color }}
                    />
                    <h2 className="text-xs font-semibold text-slate-800">{stage.label}</h2>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500">
                      {items.length}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-slate-700" title="円換算合計">
                    {formatCurrency(total, 'JPY')}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5 min-h-[240px]">
                  {items.map((opp) => {
                    const cat = getBusinessCategoryMeta(opp.businessCategory);
                    const dt = getDealTypeMeta(opp.dealType);
                    const st = getSalesTypeMeta(opp.salesType);
                    const folderPath =
                      getFolderPathLabel(opp.projectId, projects) || opp.project?.name;
                    const jpyHint = formatJpyEquivalent(opp.amount, opp.currency);
                    return (
                      <div
                        key={opp.id}
                        draggable
                        onDragStart={() => setDraggingId(opp.id)}
                        className="cursor-grab rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs transition-shadow hover:shadow-md active:cursor-grabbing"
                      >
                        <div className="flex items-start justify-between gap-1 text-[11px]">
                          <div className="flex flex-wrap gap-1">
                            <span className={`rounded px-1.5 py-0.5 font-semibold ${cat.badgeClass}`}>
                              {cat.shortLabel}
                            </span>
                            <span className={`rounded px-1.5 py-0.5 font-semibold ${dt.badgeClass}`}>
                              {dt.label}
                            </span>
                            <span className={`rounded px-1.5 py-0.5 font-medium ${st.badgeClass}`}>
                              {st.label}
                            </span>
                          </div>
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600">
                            {opp.rank}
                          </span>
                        </div>
                        <Link
                          href={`/opportunities/${opp.id}`}
                          className="mt-2 block text-sm font-semibold text-slate-900 hover:text-[#0b5cab] leading-snug"
                        >
                          {opp.name}
                        </Link>
                        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{opp.account.name}</span>
                        </div>
                        {folderPath && (
                          <div className="mt-1 inline-flex max-w-full items-center gap-1 rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-medium text-[#0b5cab]">
                            <Folder className="h-3 w-3 shrink-0" />
                            <span className="truncate">{folderPath}</span>
                          </div>
                        )}
                        {(opp.monthlyVisitTarget || (opp._count?.attachments ?? 0) > 0) && (
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            {opp.monthlyVisitTarget && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-slate-50 px-1.5 py-0.5">
                                <Target className="h-3 w-3 text-[#0b5cab]" />
                                月{opp.monthlyVisitTarget}回
                              </span>
                            )}
                            {(opp._count?.attachments ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-slate-50 px-1.5 py-0.5">
                                <Paperclip className="h-3 w-3 text-slate-400" />
                                {opp._count?.attachments}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="mt-3 flex items-end justify-between border-t border-slate-100 pt-2.5">
                          <div>
                            <div className="text-sm font-bold text-slate-900">
                              {formatCurrency(opp.amount, opp.currency)}
                            </div>
                            {jpyHint && (
                              <div className="text-[10px] text-slate-400">{jpyHint}</div>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                            <Calendar className="h-3 w-3" />
                            {formatDate(opp.closeDate)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'projects' ? (
        /* Multi-Level Folder Tree View (grouped by Account) */
        <div className="space-y-4">
          {accountSections.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
              条件に一致する商談がありません
            </div>
          ) : (
            accountSections.map((sec) => (
              <section
                key={sec.account.id}
                className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Building2 className="h-4 w-4 shrink-0 text-[#0b5cab]" />
                    <Link
                      href={`/accounts/${sec.account.id}`}
                      className="text-sm font-bold text-slate-900 hover:text-[#0b5cab] hover:underline truncate"
                    >
                      {sec.account.name}
                    </Link>
                    <Link
                      href={`/accounts/${sec.account.id}`}
                      className="text-[11px] font-medium text-[#0b5cab] hover:underline shrink-0"
                    >
                      フォルダ管理 →
                    </Link>
                  </div>
                  <div className="flex items-center gap-5 text-right shrink-0">
                    <div>
                      <div className="text-[10px] text-slate-400">加重見込額</div>
                      <div className="text-xs font-semibold text-[#0b5cab] tabular-nums">
                        {formatCurrency(sec.weightedAmount)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">
                        商談合計 ({sec.totalDeals}件)
                      </div>
                      <div className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatCurrency(sec.totalAmount)}
                      </div>
                    </div>
                  </div>
                </div>

                {sec.tree.length === 0 ? (
                  <div className="divide-y divide-slate-100">
                    {sec.rootOpps.map((opp) => renderFolderDealRow(opp))}
                  </div>
                ) : (
                  <div className="space-y-3 p-3.5">
                    {sec.tree.map((node) => renderFolderTreeNode(node))}
                    {(sec.rootOpps.length > 0 ||
                      (draggingFolderOpp?.accountId === sec.account.id &&
                        draggingFolderOpp.currentFolderId !== null)) && (() => {
                      const rootKey = `root:${sec.account.id}`;
                      const canDropRoot =
                        draggingFolderOpp?.accountId === sec.account.id &&
                        draggingFolderOpp.currentFolderId !== null;
                      const isOverRoot = dragOverFolderTarget === rootKey && canDropRoot;
                      return (
                        <div
                          onDragOver={(e) => {
                            if (!canDropRoot) return;
                            e.preventDefault();
                            e.stopPropagation();
                            e.dataTransfer.dropEffect = 'move';
                            if (dragOverFolderTarget !== rootKey) {
                              setDragOverFolderTarget(rootKey);
                            }
                          }}
                          onDragLeave={(e) => {
                            e.stopPropagation();
                            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                              if (dragOverFolderTarget === rootKey) {
                                setDragOverFolderTarget(null);
                              }
                            }
                          }}
                          onDrop={(e) => {
                            if (!canDropRoot) return;
                            e.preventDefault();
                            e.stopPropagation();
                            handleFolderOppDrop(sec.account.id, null);
                          }}
                          className={`rounded-lg border overflow-hidden transition-all ${
                            isOverRoot
                              ? 'border-[#0b5cab] ring-2 ring-[#0b5cab]/50 bg-sky-50/70'
                              : sec.rootOpps.length === 0
                              ? 'border-dashed border-sky-300 bg-sky-50/30'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div
                            className={`flex items-center justify-between border-b border-slate-100 px-3.5 py-2 text-xs font-semibold ${
                              isOverRoot
                                ? 'bg-sky-100/80 text-[#0b5cab]'
                                : 'bg-slate-50 text-slate-500'
                            }`}
                          >
                            <span>フォルダ未所属（取引先直下の商談・{sec.rootOpps.length}件）</span>
                            {canDropRoot && (
                              <span className="rounded-full bg-[#0b5cab]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0b5cab]">
                                ここにドロップしてフォルダ外へ移動
                              </span>
                            )}
                          </div>
                          {sec.rootOpps.length > 0 ? (
                            <div className="divide-y divide-slate-100">
                              {sec.rootOpps.map((opp) => renderFolderDealRow(opp))}
                            </div>
                          ) : (
                            <div className="px-4 py-3 text-center text-xs text-slate-500">
                              ここにドロップするとフォルダから取り出して取引先直下に配置します
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </section>
            ))
          )}
        </div>
      ) : (
        /* Table View */
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">商談番号</th>
                  <th className="px-4 py-3 font-medium">商談名 / 取引先・フォルダ</th>
                  <th className="px-4 py-3 font-medium">3軸分類（事業 / 形態 / 新規既存）</th>
                  <th className="px-4 py-3 font-medium">ステージ</th>
                  <th className="px-4 py-3 font-medium text-right">月間目標訪問</th>
                  <th className="px-4 py-3 font-medium text-right">見込金額</th>
                  <th className="px-4 py-3 font-medium">完了予定</th>
                  <th className="px-4 py-3 font-medium">担当者</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {opps.map((opp) => {
                  const st = getStageMeta(opp.stage);
                  const cat = getBusinessCategoryMeta(opp.businessCategory);
                  const dt = getDealTypeMeta(opp.dealType);
                  const sales = getSalesTypeMeta(opp.salesType);
                  const folderPath =
                    getFolderPathLabel(opp.projectId, projects) || opp.project?.name;
                  return (
                    <tr key={opp.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-slate-500">
                        {opp.code}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/opportunities/${opp.id}`}
                          className="font-medium text-slate-900 hover:text-[#0b5cab]"
                        >
                          {opp.name}
                        </Link>
                        <div className="text-xs text-slate-500">{opp.account.name}</div>
                        {folderPath && (
                          <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#0b5cab]">
                            <Folder className="h-3 w-3 shrink-0" />
                            {folderPath}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${cat.badgeClass}`}>
                            {cat.shortLabel}
                          </span>
                          <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${dt.badgeClass}`}>
                            {dt.label}
                          </span>
                          <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${sales.badgeClass}`}>
                            {sales.label}
                          </span>
                        </div>
                        {opp.dealType === 'MASS_PRODUCTION' && opp.massProdStartMonth && (
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            量産: {opp.massProdStartMonth}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                          style={{ backgroundColor: st.color }}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right text-xs text-slate-600">
                        {opp.monthlyVisitTarget ? `月 ${opp.monthlyVisitTarget} 回` : '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right font-semibold text-slate-900">
                        <div>{formatCurrency(opp.amount, opp.currency)}</div>
                        {opp.currency && opp.currency !== 'JPY' && (
                          <div className="text-[11px] font-normal text-slate-400">
                            {formatJpyEquivalent(opp.amount, opp.currency)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500">
                        {formatDate(opp.closeDate)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">
                        {opp.owner?.name ?? '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Opportunity Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="新規商談登録"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">商談名 *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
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
                    projectId: '',
                    currency: selected?.currency || 'JPY',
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
              <label className="mb-1 block text-xs font-medium text-slate-700">
                所属フォルダ（任意）
              </label>
              <select
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                disabled={!form.accountId}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none disabled:bg-slate-100"
              >
                <option value="">
                  {form.accountId ? 'フォルダに入れない（取引先直下）' : '先に取引先を選択'}
                </option>
                {accountFolderOptionsForForm.map((opt) => (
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
                  事業・商材区分 *
                </label>
                <select
                  value={form.businessCategory}
                  onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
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
                  取引・収益形態 *
                </label>
                <select
                  value={form.dealType}
                  onChange={(e) => setForm({ ...form, dealType: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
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
                  新規 / 既存区分 *
                </label>
                <select
                  value={form.salesType}
                  onChange={(e) => setForm({ ...form, salesType: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
                >
                  {SALES_TYPES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">ステージ</label>
              <select
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              >
                {OPPORTUNITY_STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label} ({s.probability}%)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">見込金額 / 通貨</label>
              <div className="flex gap-1.5">
                <select
                  aria-label="通貨"
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="w-24 shrink-0 rounded-lg border border-slate-300 px-2 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                月間目標訪問回数（回/月）
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="例: 2（2ヶ月に1回なら0.5）"
                value={form.monthlyVisitTarget}
                onChange={(e) => setForm({ ...form, monthlyVisitTarget: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">完了予定日</label>
              <input
                type="date"
                value={form.closeDate}
                onChange={(e) => setForm({ ...form, closeDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>

            {form.dealType === 'MASS_PRODUCTION' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-indigo-700">
                    量産開始年月（例: 2027-04）
                  </label>
                  <input
                    type="month"
                    value={form.massProdStartMonth}
                    onChange={(e) => setForm({ ...form, massProdStartMonth: e.target.value })}
                    className="w-full rounded-lg border border-indigo-300 bg-indigo-50/30 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-indigo-700">
                    年間予定数量（台 / 個）
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.annualVolume}
                    onChange={(e) => setForm({ ...form, annualVolume: e.target.value })}
                    className="w-full rounded-lg border border-indigo-300 bg-indigo-50/30 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">担当者</label>
              <select
                value={form.ownerId}
                onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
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
              <label className="mb-1 block text-xs font-medium text-slate-700">ランク</label>
              <select
                value={form.rank}
                onChange={(e) => setForm({ ...form, rank: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              >
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
                <option value="D">D</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">競合</label>
              <input
                value={form.competitor}
                onChange={(e) => setForm({ ...form, competitor: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">ネクストステップ</label>
              <input
                value={form.nextStep}
                onChange={(e) => setForm({ ...form, nextStep: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-medium text-white hover:bg-[#084887]"
            >
              登録する
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
