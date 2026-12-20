'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  Globe,
  Phone,
  MapPin,
  Star,
  Pencil,
  Trash2,
  Target,
  Folder,
  FolderOpen,
  FolderPlus,
  ChevronDown,
  ChevronRight,
  Plus,
  GripVertical,
} from 'lucide-react';
import { Modal } from '@/components/Modal';
import { AttachmentPanel, AttachmentItem } from '@/components/AttachmentPanel';
import { useAuth } from '@/components/AuthContext';
import { useCurrency } from '@/components/CurrencyContext';
import {
  ACCOUNT_CATEGORIES,
  ACCOUNT_STATUSES,
  BUSINESS_CATEGORIES,
  CURRENCIES,
  DEAL_TYPES,
  OPPORTUNITY_STAGES,
  PROJECT_STATUSES,
  SALES_CHANNELS,
  SALES_TYPES,
  formatCurrency,
  formatDate,
  getAccountCategoryMeta,
  getAccountStatusMeta,
  getActivityTypeLabel,
  getBusinessCategoryMeta,
  getDealTypeMeta,
  getProjectStatusMeta,
  getQuoteStatusLabel,
  getSalesChannelMeta,
  getSalesTypeMeta,
  getStageMeta,
} from '@/lib/constants';
import { buildFolderTree, flattenFolderOptions, FolderTreeNode } from '@/lib/folderTree';

interface AccountOppItem {
  id: string;
  code: string;
  name: string;
  projectId?: string | null;
  project?: { id: string; code: string; name: string; status: string } | null;
  businessCategory?: string;
  dealType?: string;
  salesType?: string;
  stage: string;
  probability: number;
  amount: number;
  currency?: string | null;
  closeDate?: string | null;
  owner?: { name: string } | null;
}

interface AccountFolderItem {
  id: string;
  code: string;
  name: string;
  status: string;
  targetPeriod?: string | null;
  description?: string | null;
  parentProjectId?: string | null;
  owner?: { name: string } | null;
  opportunities: AccountOppItem[];
}

interface AccountContactItem {
  id: string;
  lastName: string;
  firstName: string;
  department?: string | null;
  title?: string | null;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
  isKeyPerson: boolean;
}

interface AccountOptionRef {
  id: string;
  code: string;
  name: string;
  accountCategory?: string;
}

interface AccountDetail {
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
  parentAccount?: { id: string; name: string } | null;
  childAccounts: Array<{ id: string; code: string; name: string }>;
  distributorAccountId?: string | null;
  distributorAccount?: AccountOptionRef | null;
  repAccountId?: string | null;
  repAccount?: AccountOptionRef | null;
  emsAccountId?: string | null;
  emsAccount?: AccountOptionRef | null;
  distributedAccounts?: AccountOptionRef[];
  repAccounts?: AccountOptionRef[];
  emsAccounts?: AccountOptionRef[];
  ownerId?: string | null;
  owner?: { id?: string; name: string } | null;
  contacts: AccountContactItem[];
  projects: AccountFolderItem[];
  opportunities: AccountOppItem[];
  activities: Array<{
    id: string;
    type: string;
    subject: string;
    description?: string | null;
    activityDate: string;
    owner?: { name: string } | null;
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

export default function AccountDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { canDelete } = useAuth();
  const { toJpy, formatJpyEquivalent } = useCurrency();
  const [account, setAccount] = useState<AccountDetail | null>(null);
  const [allAccounts, setAllAccounts] = useState<AccountOptionRef[]>([]);
  const [allUsers, setAllUsers] = useState<Array<{ id: string; name: string }>>([]);
  const [tab, setTab] = useState<
    'opportunities' | 'contacts' | 'activities' | 'quotes' | 'attachments'
  >('opportunities');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [dragItem, setDragItem] = useState<{
    type: 'opp' | 'folder';
    id: string;
    currentParentId: string | null;
  } | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null); // folderId or '__ROOT__'
  const [editOpen, setEditOpen] = useState(false);

  // Contact create / edit modal state
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<AccountContactItem | null>(null);
  const [contactForm, setContactForm] = useState({
    lastName: '',
    firstName: '',
    department: '',
    title: '',
    email: '',
    phone: '',
    notes: '',
    isKeyPerson: false,
  });

  // Folder create / edit modal state
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<AccountFolderItem | null>(null);
  const [folderForm, setFolderForm] = useState({
    name: '',
    parentProjectId: '',
    status: 'ACTIVE',
    targetPeriod: '',
    description: '',
  });

  // Quick Add Opportunity modal state (folder optional)
  const [oppModalOpen, setOppModalOpen] = useState(false);
  const [newOppForm, setNewOppForm] = useState({
    name: '',
    projectId: '',
    businessCategory: 'PRODUCT_SALES',
    dealType: 'SPOT',
    salesType: 'EXISTING_EXPANSION',
    stage: 'QUALIFICATION',
    amount: '',
    currency: 'JPY',
    closeDate: '',
  });

  const [editForm, setEditForm] = useState({
    erpCode: '',
    name: '',
    nameEn: '',
    nameKana: '',
    accountCategory: 'SET_MAKER',
    salesChannel: 'DIRECT',
    accountStatus: 'ACTIVE',
    country: '',
    currency: 'JPY',
    industry: '',
    rank: 'B',
    monthlyVisitTarget: '',
    phone: '',
    website: '',
    address: '',
    parentAccountId: '',
    distributorAccountId: '',
    repAccountId: '',
    emsAccountId: '',
    ownerId: '',
    description: '',
  });

  const loadAccount = useCallback(async () => {
    if (!params?.id) return;
    const [res, accListRes, usrRes] = await Promise.all([
      fetch(`/api/accounts/${params.id}`),
      fetch('/api/accounts'),
      fetch('/api/users'),
    ]);
    if (accListRes.ok) setAllAccounts(await accListRes.json());
    if (usrRes.ok) setAllUsers(await usrRes.json());
    if (res.ok) {
      const data: AccountDetail = await res.json();
      setAccount(data);
      setEditForm({
        erpCode: data.erpCode ?? '',
        name: data.name,
        nameEn: data.nameEn ?? '',
        nameKana: data.nameKana ?? '',
        accountCategory: data.accountCategory || 'SET_MAKER',
        salesChannel: data.salesChannel || 'DIRECT',
        accountStatus: data.accountStatus || 'ACTIVE',
        country: data.country ?? '',
        currency: data.currency || 'JPY',
        industry: data.industry ?? '',
        rank: data.rank,
        monthlyVisitTarget:
          data.monthlyVisitTarget !== null && data.monthlyVisitTarget !== undefined
            ? String(data.monthlyVisitTarget)
            : '',
        phone: data.phone ?? '',
        website: data.website ?? '',
        address: data.address ?? '',
        parentAccountId: data.parentAccountId ?? data.parentAccount?.id ?? '',
        distributorAccountId: data.distributorAccountId ?? data.distributorAccount?.id ?? '',
        repAccountId: data.repAccountId ?? data.repAccount?.id ?? '',
        emsAccountId: data.emsAccountId ?? data.emsAccount?.id ?? '',
        ownerId: data.ownerId ?? data.owner?.id ?? '',
        description: data.description ?? '',
      });
    }
  }, [params?.id]);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  const openCreateContact = () => {
    setEditingContact(null);
    setContactForm({
      lastName: '',
      firstName: '',
      department: '',
      title: '',
      email: '',
      phone: '',
      notes: '',
      isKeyPerson: false,
    });
    setContactModalOpen(true);
  };

  const openEditContact = (c: AccountContactItem) => {
    setEditingContact(c);
    setContactForm({
      lastName: c.lastName,
      firstName: c.firstName,
      department: c.department ?? '',
      title: c.title ?? '',
      email: c.email ?? '',
      phone: c.phone ?? '',
      notes: c.notes ?? '',
      isKeyPerson: c.isKeyPerson,
    });
    setContactModalOpen(true);
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    const url = editingContact ? `/api/contacts/${editingContact.id}` : '/api/contacts';
    const method = editingContact ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...contactForm, accountId: account.id }),
    });
    if (res.ok) {
      setContactModalOpen(false);
      setEditingContact(null);
      loadAccount();
    }
  };

  const handleToggleContactKeyPerson = async (c: AccountContactItem) => {
    const res = await fetch(`/api/contacts/${c.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isKeyPerson: !c.isKeyPerson }),
    });
    if (res.ok) loadAccount();
  };

  const handleDeleteContact = async (c: AccountContactItem) => {
    if (!confirm(`取引先責任者「${c.lastName} ${c.firstName}」を削除しますか？`)) return;
    const res = await fetch(`/api/contacts/${c.id}`, { method: 'DELETE' });
    if (res.ok) {
      loadAccount();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || '削除に失敗しました');
    }
  };

  const toggleCollapse = (folderId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  };

  const openCreateFolder = (parentId = '') => {
    setEditingFolder(null);
    setFolderForm({
      name: '',
      parentProjectId: parentId,
      status: 'ACTIVE',
      targetPeriod: '',
      description: '',
    });
    setFolderModalOpen(true);
  };

  const openEditFolder = (folder: AccountFolderItem) => {
    setEditingFolder(folder);
    setFolderForm({
      name: folder.name,
      parentProjectId: folder.parentProjectId ?? '',
      status: folder.status || 'ACTIVE',
      targetPeriod: folder.targetPeriod ?? '',
      description: folder.description ?? '',
    });
    setFolderModalOpen(true);
  };

  const openCreateOpp = (folderId = '') => {
    setNewOppForm({
      name: '',
      projectId: folderId,
      businessCategory: 'PRODUCT_SALES',
      dealType: 'SPOT',
      salesType: 'EXISTING_EXPANSION',
      stage: 'QUALIFICATION',
      amount: '',
      currency: account?.currency || 'JPY',
      closeDate: '',
    });
    setOppModalOpen(true);
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    const res = await fetch(`/api/accounts/${account.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      setEditOpen(false);
      loadAccount();
    }
  };

  const handleSaveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account || !folderForm.name.trim()) return;
    const url = editingFolder ? `/api/projects/${editingFolder.id}` : '/api/projects';
    const method = editingFolder ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...folderForm,
        parentProjectId: folderForm.parentProjectId || null,
        accountId: account.id,
      }),
    });
    if (res.ok) {
      setFolderModalOpen(false);
      setEditingFolder(null);
      loadAccount();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'フォルダの保存に失敗しました');
    }
  };

  const handleDeleteFolder = async (folder: AccountFolderItem) => {
    if (
      !confirm(
        `フォルダ「${folder.name}」を削除しますか？\n※中の商談やサブフォルダは削除されず、上位階層へ移動されます。`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/projects/${folder.id}`, { method: 'DELETE' });
    if (res.ok) {
      loadAccount();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'フォルダの削除に失敗しました');
    }
  };

  const handleMoveOppFolder = async (oppId: string, nextFolderId: string) => {
    const targetId = nextFolderId || null;
    setAccount((prev) =>
      prev
        ? {
            ...prev,
            opportunities: prev.opportunities.map((o) =>
              o.id === oppId ? { ...o, projectId: targetId } : o
            ),
          }
        : prev
    );
    const res = await fetch(`/api/opportunities/${oppId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: targetId }),
    });
    if (res.ok) {
      loadAccount();
    } else {
      loadAccount();
    }
  };

  const handleMoveFolderParent = async (folderId: string, nextParentId: string | null) => {
    setAccount((prev) =>
      prev
        ? {
            ...prev,
            projects: prev.projects.map((p) =>
              p.id === folderId ? { ...p, parentProjectId: nextParentId } : p
            ),
          }
        : prev
    );
    const res = await fetch(`/api/projects/${folderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parentProjectId: nextParentId }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'フォルダの移動に失敗しました');
    }
    loadAccount();
  };

  const isDescendantFolder = (folderId: string, possibleAncestorId: string): boolean => {
    if (!account) return false;
    const byId = new Map(account.projects.map((p) => [p.id, p]));
    const visited = new Set<string>();
    let cur: string | null | undefined = folderId;
    while (cur && !visited.has(cur)) {
      if (cur === possibleAncestorId) return true;
      visited.add(cur);
      cur = byId.get(cur)?.parentProjectId ?? null;
    }
    return false;
  };

  const canDropOnFolder = (targetFolderId: string): boolean => {
    if (!dragItem) return false;
    if (dragItem.currentParentId === targetFolderId) return false;
    if (dragItem.type === 'folder') {
      if (dragItem.id === targetFolderId) return false;
      if (isDescendantFolder(targetFolderId, dragItem.id)) return false;
    }
    return true;
  };

  const canDropOnRoot = (): boolean => {
    if (!dragItem) return false;
    return dragItem.currentParentId !== null;
  };

  const handleDropOnTarget = async (targetFolderId: string | null) => {
    const item = dragItem;
    setDragItem(null);
    setDragOverTarget(null);
    if (!item) return;

    if (targetFolderId !== null) {
      // Auto-expand destination folder so user sees the moved item immediately
      setCollapsedIds((prev) => {
        if (!prev.has(targetFolderId)) return prev;
        const next = new Set(prev);
        next.delete(targetFolderId);
        return next;
      });
    }

    if (item.type === 'opp') {
      if (item.currentParentId === targetFolderId) return;
      await handleMoveOppFolder(item.id, targetFolderId ?? '');
    } else {
      if (item.id === targetFolderId || item.currentParentId === targetFolderId) return;
      if (targetFolderId && isDescendantFolder(targetFolderId, item.id)) return;
      await handleMoveFolderParent(item.id, targetFolderId);
    }
  };

  const handleCreateOpp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account || !newOppForm.name.trim()) return;
    const res = await fetch('/api/opportunities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newOppForm,
        accountId: account.id,
        projectId: newOppForm.projectId || null,
      }),
    });
    if (res.ok) {
      setOppModalOpen(false);
      loadAccount();
    }
  };

  const handleDelete = async () => {
    if (
      !account ||
      !confirm(`取引先「${account.name}」を削除しますか？関連する商談・担当者も削除されます。`)
    )
      return;
    const res = await fetch(`/api/accounts/${account.id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/accounts');
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error || '削除に失敗しました');
    }
  };

  if (!account) {
    return <div className="p-8 text-center text-sm text-slate-500">読み込み中...</div>;
  }

  const now = new Date();
  const thisMonthVisits = account.activities.filter((a) => {
    const d = new Date(a.activityDate);
    return (
      (a.type === 'VISIT' || a.type === 'ONLINE') &&
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth()
    );
  }).length;

  const folders = account.projects || [];
  const folderTree = buildFolderTree(folders, account.opportunities, (o) =>
    toJpy(o.amount, o.currency)
  );
  const flatFolderOptions = flattenFolderOptions(folders);
  const editableParentOptions = flattenFolderOptions(folders, editingFolder?.id);
  const folderIdSet = new Set(folders.map((f) => f.id));
  const rootOpps = account.opportunities.filter((o) => !o.projectId || !folderIdSet.has(o.projectId));

  const renderOppRow = (opp: AccountOppItem) => {
    const st = getStageMeta(opp.stage);
    const cat = getBusinessCategoryMeta(opp.businessCategory);
    const dt = getDealTypeMeta(opp.dealType);
    const sales = getSalesTypeMeta(opp.salesType);
    const isDraggingThis = dragItem?.type === 'opp' && dragItem.id === opp.id;
    const jpyHint = formatJpyEquivalent(opp.amount, opp.currency);
    return (
      <div
        key={opp.id}
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', `opp:${opp.id}`);
          setDragItem({ type: 'opp', id: opp.id, currentParentId: opp.projectId ?? null });
        }}
        onDragEnd={() => {
          setDragItem(null);
          setDragOverTarget(null);
        }}
        className={`flex flex-wrap items-center justify-between gap-2 py-2.5 px-3 hover:bg-slate-50/80 rounded-lg transition-all cursor-grab active:cursor-grabbing ${
          isDraggingThis ? 'opacity-40 ring-1 ring-sky-300 bg-sky-50/40' : ''
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <GripVertical
            className="h-4 w-4 shrink-0 text-slate-300 hover:text-slate-500"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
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
                className="text-sm font-medium text-slate-900 hover:text-[#0b5cab]"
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
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {folders.length > 0 && (
            <select
              value={opp.projectId ?? ''}
              onChange={(e) => handleMoveOppFolder(opp.id, e.target.value)}
              onMouseDown={(e) => e.stopPropagation()}
              title="所属フォルダを移動"
              className="max-w-[160px] rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 hover:border-slate-300 focus:border-[#0b5cab] focus:outline-none"
            >
              <option value="">📁 フォルダ外（直下）</option>
              {flatFolderOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.indentLabel}
                </option>
              ))}
            </select>
          )}
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
            style={{ backgroundColor: st.color }}
          >
            {st.label}
          </span>
          <div className="min-w-[96px] text-right">
            <div className="font-semibold text-slate-900 tabular-nums">
              {formatCurrency(opp.amount, opp.currency)}
            </div>
            {jpyHint && <div className="text-[10px] text-slate-400 tabular-nums">{jpyHint}</div>}
          </div>
        </div>
      </div>
    );
  };

  const renderFolderNode = (node: FolderTreeNode<AccountFolderItem, AccountOppItem>) => {
    const { folder, depth, directOpportunities, children, totalAmount, totalDealCount } = node;
    const isCollapsed = collapsedIds.has(folder.id);
    const pStatus = getProjectStatusMeta(folder.status);
    const isDraggingThis = dragItem?.type === 'folder' && dragItem.id === folder.id;
    const canDropHere = canDropOnFolder(folder.id);
    const isOverHere = dragOverTarget === folder.id && canDropHere;

    return (
      <div
        key={folder.id}
        onDragOver={(e) => {
          if (!canDropHere) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverTarget !== folder.id) {
            setDragOverTarget(folder.id);
          }
        }}
        onDragLeave={(e) => {
          e.stopPropagation();
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            if (dragOverTarget === folder.id) {
              setDragOverTarget(null);
            }
          }
        }}
        onDrop={(e) => {
          if (!canDropHere) return;
          e.preventDefault();
          e.stopPropagation();
          handleDropOnTarget(folder.id);
        }}
        className={`rounded-xl border overflow-hidden transition-all ${
          isOverHere
            ? 'border-[#0b5cab] ring-2 ring-[#0b5cab]/50 bg-sky-50/70 shadow-sm'
            : depth === 0
            ? 'border-sky-200/80 bg-white shadow-xs'
            : 'border-slate-200/90 bg-slate-50/40'
        } ${isDraggingThis ? 'opacity-45' : ''}`}
      >
        {/* Folder Header (draggable to nest/re-parent folder) */}
        <div
          draggable
          onDragStart={(e) => {
            e.stopPropagation();
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', `folder:${folder.id}`);
            setDragItem({
              type: 'folder',
              id: folder.id,
              currentParentId: folder.parentProjectId ?? null,
            });
          }}
          onDragEnd={() => {
            setDragItem(null);
            setDragOverTarget(null);
          }}
          className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 cursor-grab active:cursor-grabbing ${
            isOverHere
              ? 'bg-sky-100/80'
              : depth === 0
              ? 'bg-sky-50/50'
              : 'bg-slate-100/60'
          } ${!isCollapsed ? 'border-b border-slate-100' : ''}`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <GripVertical
              className="h-4 w-4 shrink-0 text-slate-300 hover:text-slate-500"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => toggleCollapse(folder.id)}
              aria-label={isCollapsed ? 'フォルダを開く' : 'フォルダを閉じる'}
              className="rounded p-1 text-slate-500 hover:bg-white/80 hover:text-slate-800"
            >
              {isCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => toggleCollapse(folder.id)}
              className="flex items-center gap-2 text-left min-w-0"
            >
              {isCollapsed ? (
                <Folder className="h-4 w-4 shrink-0 text-amber-500 fill-amber-100" />
              ) : (
                <FolderOpen className="h-4 w-4 shrink-0 text-amber-500 fill-amber-100" />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-bold text-slate-900 truncate">{folder.name}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${pStatus.badgeClass}`}>
                    {pStatus.label}
                  </span>
                  {folder.targetPeriod && (
                    <span className="text-[11px] text-slate-500">{folder.targetPeriod}</span>
                  )}
                  {isOverHere && (
                    <span className="rounded-full bg-[#0b5cab] px-2 py-0.5 text-[10px] font-semibold text-white">
                      ここにドロップして移動
                    </span>
                  )}
                </div>
                {folder.description && !isCollapsed && (
                  <p className="text-[11px] text-slate-500 line-clamp-1">{folder.description}</p>
                )}
              </div>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="text-right mr-1">
              <span className="text-[11px] text-slate-400 mr-1.5">計 {totalDealCount}件</span>
              <span className="text-sm font-bold text-slate-900 tabular-nums">
                {formatCurrency(totalAmount)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => openCreateFolder(folder.id)}
              title="このフォルダの中にサブフォルダを作成"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <FolderPlus className="h-3 w-3 text-amber-600" />
              サブフォルダ
            </button>
            <button
              type="button"
              onClick={() => openCreateOpp(folder.id)}
              className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0b5cab] hover:bg-sky-50"
            >
              <Plus className="h-3 w-3" />
              商談
            </button>
            <button
              type="button"
              onClick={() => openEditFolder(folder)}
              title="フォルダを編集"
              className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-700"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={() => handleDeleteFolder(folder)}
                title="フォルダを削除"
                className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Folder Body */}
        {!isCollapsed && (
          <div className="p-2.5 space-y-2.5">
            {directOpportunities.length > 0 && (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-100 bg-white">
                {directOpportunities.map(renderOppRow)}
              </div>
            )}

            {children.length > 0 && (
              <div className="ml-2 sm:ml-4 pl-3 border-l-2 border-slate-200 space-y-2.5">
                {children.map((child) => renderFolderNode(child))}
              </div>
            )}

            {directOpportunities.length === 0 && children.length === 0 && (
              <p className="px-3 py-1.5 text-xs text-slate-400">
                このフォルダは空です（商談やフォルダをここにドラッグ＆ドロップ、または上のボタンから追加できます）
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/accounts"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          取引先一覧に戻る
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

      {/* Record Highlights Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0b5cab]/10 text-[#0b5cab]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs text-slate-400">{account.code}</span>
                {account.erpCode && (
                  <span className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#0b5cab]">
                    基幹: {account.erpCode}
                  </span>
                )}
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                    getAccountCategoryMeta(account.accountCategory).badgeClass
                  }`}
                >
                  {getAccountCategoryMeta(account.accountCategory).label}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                    getSalesChannelMeta(account.salesChannel).badgeClass
                  }`}
                >
                  {getSalesChannelMeta(account.salesChannel).label}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                    getAccountStatusMeta(account.accountStatus).badgeClass
                  }`}
                >
                  {getAccountStatusMeta(account.accountStatus).label}
                </span>
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-800">
                  Rank {account.rank}
                </span>
              </div>
              <h1 className="mt-1 text-xl font-bold text-slate-900">{account.name}</h1>
              {(account.nameKana || account.nameEn) && (
                <p className="text-xs text-slate-400">
                  {[account.nameKana, account.nameEn].filter(Boolean).join(' / ')}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs">
            <div>
              <div className="text-slate-400">今月訪問 / 目標</div>
              <div className="mt-0.5 inline-flex items-center gap-1 font-semibold text-slate-800">
                <Target className="h-3.5 w-3.5 text-[#0b5cab]" />
                {thisMonthVisits} / {account.monthlyVisitTarget ?? '—'} 回
              </div>
            </div>
            <div>
              <div className="text-slate-400">業種 / 所在国・通貨</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-medium text-slate-800">
                <span>{[account.industry, account.country].filter(Boolean).join(' ・ ') || '—'}</span>
                <span className="rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                  {account.currency || 'JPY'}
                </span>
              </div>
            </div>
            <div>
              <div className="text-slate-400">主幹担当</div>
              <div className="mt-0.5 font-medium text-slate-800">{account.owner?.name ?? '—'}</div>
            </div>
            <div>
              <div className="text-slate-400">親グループ</div>
              <div className="mt-0.5 font-medium text-slate-800">
                {account.parentAccount ? (
                  <Link
                    href={`/accounts/${account.parentAccount.id}`}
                    className="text-[#0b5cab] hover:underline"
                  >
                    {account.parentAccount.name}
                  </Link>
                ) : (
                  '—'
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Partner / Channel Relationships */}
        {(account.distributorAccount ||
          account.repAccount ||
          account.emsAccount ||
          (account.distributedAccounts && account.distributedAccounts.length > 0) ||
          (account.repAccounts && account.repAccounts.length > 0) ||
          (account.emsAccounts && account.emsAccounts.length > 0)) && (
          <div className="mt-3 flex flex-wrap gap-3 border-t border-slate-100 pt-3 text-xs">
            {account.distributorAccount && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-1 text-amber-900">
                <span className="font-semibold">経由代理店・商社:</span>
                <Link
                  href={`/accounts/${account.distributorAccount.id}`}
                  className="font-medium underline hover:text-amber-700"
                >
                  {account.distributorAccount.name}
                </Link>
              </span>
            )}
            {account.repAccount && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-violet-50 border border-violet-200 px-2.5 py-1 text-violet-900">
                <span className="font-semibold">担当REP:</span>
                <Link
                  href={`/accounts/${account.repAccount.id}`}
                  className="font-medium underline hover:text-violet-700"
                >
                  {account.repAccount.name}
                </Link>
              </span>
            )}
            {account.emsAccount && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-teal-50 border border-teal-200 px-2.5 py-1 text-teal-900">
                <span className="font-semibold">EMS先:</span>
                <Link
                  href={`/accounts/${account.emsAccount.id}`}
                  className="font-medium underline hover:text-teal-700"
                >
                  {account.emsAccount.name}
                </Link>
              </span>
            )}
            {account.distributedAccounts && account.distributedAccounts.length > 0 && (
              <span className="inline-flex flex-wrap items-center gap-1.5 rounded-md bg-slate-50 border border-slate-200 px-2.5 py-1 text-slate-700">
                <span className="font-semibold">担当顧客（代理店経由）:</span>
                {account.distributedAccounts.map((c) => (
                  <Link
                    key={c.id}
                    href={`/accounts/${c.id}`}
                    className="text-[#0b5cab] hover:underline"
                  >
                    {c.name}
                  </Link>
                ))}
              </span>
            )}
            {account.repAccounts && account.repAccounts.length > 0 && (
              <span className="inline-flex flex-wrap items-center gap-1.5 rounded-md bg-slate-50 border border-slate-200 px-2.5 py-1 text-slate-700">
                <span className="font-semibold">担当顧客（REP）:</span>
                {account.repAccounts.map((c) => (
                  <Link
                    key={c.id}
                    href={`/accounts/${c.id}`}
                    className="text-[#0b5cab] hover:underline"
                  >
                    {c.name}
                  </Link>
                ))}
              </span>
            )}
            {account.emsAccounts && account.emsAccounts.length > 0 && (
              <span className="inline-flex flex-wrap items-center gap-1.5 rounded-md bg-slate-50 border border-slate-200 px-2.5 py-1 text-slate-700">
                <span className="font-semibold">受託先顧客（EMS）:</span>
                {account.emsAccounts.map((c) => (
                  <Link
                    key={c.id}
                    href={`/accounts/${c.id}`}
                    className="text-[#0b5cab] hover:underline"
                  >
                    {c.name}
                  </Link>
                ))}
              </span>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-5 border-t border-slate-100 pt-4 text-xs text-slate-600">
          {account.phone && (
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              {account.phone}
            </span>
          )}
          {account.address && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {account.address}
            </span>
          )}
          {account.website && (
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-slate-400" />
              {account.website}
            </span>
          )}
        </div>
        {account.description && (
          <p className="mt-3 text-sm text-slate-600">{account.description}</p>
        )}
      </div>

      {/* Related Tabs */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex overflow-x-auto border-b border-slate-200 px-4">
          {[
            {
              key: 'opportunities',
              label:
                folders.length > 0
                  ? `商談・フォルダ (${account.opportunities.length}件)`
                  : `商談 (${account.opportunities.length})`,
            },
            { key: 'contacts', label: `取引先責任者 (${account.contacts.length})` },
            { key: 'activities', label: `活動履歴 (${account.activities.length})` },
            { key: 'quotes', label: `見積り (${account.quotes.length})` },
            { key: 'attachments', label: `添付資料 (${(account.attachments || []).length})` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as typeof tab)}
              className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                tab === t.key
                  ? 'border-[#0b5cab] text-[#0b5cab]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5">
          {tab === 'opportunities' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                  必要な取引先だけフォルダ（多階層可）で整理できます。商談やフォルダはドラッグ＆ドロップ（またはプルダウン）で移動できます。
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openCreateFolder('')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FolderPlus className="h-3.5 w-3.5 text-amber-600" />
                    フォルダを作成
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreateOpp('')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#084887]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    商談を追加
                  </button>
                </div>
              </div>

              {/* Multi-Level Folder Tree */}
              {folderTree.length > 0 && (
                <div className="space-y-3">
                  {folderTree.map((rootNode) => renderFolderNode(rootNode))}
                </div>
              )}

              {/* Root / Folderless Opportunities & Root Drop Zone */}
              {(rootOpps.length > 0 || (folderTree.length > 0 && canDropOnRoot())) && (
                folderTree.length > 0 ? (
                  <div
                    onDragOver={(e) => {
                      if (!canDropOnRoot()) return;
                      e.preventDefault();
                      e.stopPropagation();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverTarget !== '__ROOT__') {
                        setDragOverTarget('__ROOT__');
                      }
                    }}
                    onDragLeave={(e) => {
                      e.stopPropagation();
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        if (dragOverTarget === '__ROOT__') {
                          setDragOverTarget(null);
                        }
                      }
                    }}
                    onDrop={(e) => {
                      if (!canDropOnRoot()) return;
                      e.preventDefault();
                      e.stopPropagation();
                      handleDropOnTarget(null);
                    }}
                    className={`rounded-xl border transition-all overflow-hidden ${
                      dragOverTarget === '__ROOT__' && canDropOnRoot()
                        ? 'border-[#0b5cab] ring-2 ring-[#0b5cab]/50 bg-sky-50/70'
                        : rootOpps.length === 0
                        ? 'border-dashed border-sky-300 bg-sky-50/30'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between border-b border-slate-100 px-4 py-2 text-xs font-semibold ${
                        dragOverTarget === '__ROOT__' && canDropOnRoot()
                          ? 'bg-sky-100/80 text-[#0b5cab]'
                          : 'bg-slate-50 text-slate-600'
                      }`}
                    >
                      <span>直下の商談（フォルダ外：{rootOpps.length}件）</span>
                      {canDropOnRoot() && (
                        <span className="rounded-full bg-[#0b5cab]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0b5cab]">
                          ここにドロップしてフォルダ外（最上位）へ移動
                        </span>
                      )}
                    </div>
                    {rootOpps.length > 0 ? (
                      <div className="divide-y divide-slate-100 p-2">
                        {rootOpps.map(renderOppRow)}
                      </div>
                    ) : (
                      <div className="px-4 py-4 text-center text-xs text-slate-500">
                        {dragItem?.type === 'folder'
                          ? 'ここにドロップすると最上位フォルダになります'
                          : 'ここにドロップするとフォルダから取り出して取引先直下に配置します'}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white p-1">
                    {rootOpps.map(renderOppRow)}
                  </div>
                )
              )}

              {folderTree.length === 0 && rootOpps.length === 0 && (
                <p className="text-sm text-slate-400">関連する商談はまだありません</p>
              )}
            </div>
          )}

          {tab === 'contacts' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500">
                  ★アイコンのクリックで決裁者・キーマンのON/OFFを切り替えられます。
                </p>
                <button
                  type="button"
                  onClick={openCreateContact}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0b5cab] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#084887]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  責任者を追加
                </button>
              </div>
              {account.contacts.length === 0 ? (
                <p className="text-sm text-slate-400">登録されている取引先責任者はまだありません</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {account.contacts.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-slate-200 p-3.5 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-medium text-slate-900">
                          <button
                            type="button"
                            onClick={() => handleToggleContactKeyPerson(c)}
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
                              キーマン
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {[c.department, c.title].filter(Boolean).join(' / ') || '—'}
                        </div>
                        <div className="mt-1.5 text-xs text-slate-500">
                          {c.email ?? '—'} / {c.phone ?? '—'}
                        </div>
                        {c.notes && (
                          <p className="mt-1 text-xs text-slate-500 whitespace-pre-wrap">{c.notes}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditContact(c)}
                          title="責任者を編集"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteContact(c)}
                            title="責任者を削除"
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'activities' && (
            <div className="space-y-3">
              {account.activities.map((a) => (
                <div key={a.id} className="rounded-lg border border-slate-200 p-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                      {getActivityTypeLabel(a.type)}
                    </span>
                    <span>
                      {formatDate(a.activityDate)} {a.owner ? `・ ${a.owner.name}` : ''}
                    </span>
                  </div>
                  <div className="mt-1.5 font-medium text-slate-900">{a.subject}</div>
                  {a.description && (
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{a.description}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'quotes' && (
            <div className="divide-y divide-slate-100">
              {account.quotes.length === 0 ? (
                <p className="text-sm text-slate-400">関連する見積りはありません</p>
              ) : (
                account.quotes.map((q) => (
                  <div key={q.id} className="flex items-center justify-between py-3">
                    <div>
                      <div className="font-medium text-slate-900">{q.title}</div>
                      <div className="text-xs text-slate-400">
                        {q.quoteNumber} ・ 発行日 {formatDate(q.issueDate)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {getQuoteStatusLabel(q.status)}
                      </span>
                      <div className="text-right">
                        <div className="font-semibold text-slate-900">
                          {formatCurrency(q.totalAmount, q.currency)}
                        </div>
                        {q.currency && q.currency !== 'JPY' && (
                          <div className="text-[11px] text-slate-400">
                            {formatJpyEquivalent(q.totalAmount, q.currency)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'attachments' && (
            <AttachmentPanel
              attachments={account.attachments || []}
              accountId={account.id}
              onChanged={loadAccount}
              title="取引先関連資料・添付ファイル"
            />
          )}
        </div>
      </div>

      {/* Edit Account Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="取引先情報の編集"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleEditSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">取引先名 *</label>
              <input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                基幹システム取引先コード (ERP)
              </label>
              <input
                value={editForm.erpCode}
                onChange={(e) => setEditForm({ ...editForm, erpCode: e.target.value })}
                placeholder="例: ERP-10001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">カナ表記</label>
              <input
                value={editForm.nameKana}
                onChange={(e) => setEditForm({ ...editForm, nameKana: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">英語表記</label>
              <input
                value={editForm.nameEn}
                onChange={(e) => setEditForm({ ...editForm, nameEn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  取引先分類
                </label>
                <select
                  value={editForm.accountCategory}
                  onChange={(e) => setEditForm({ ...editForm, accountCategory: e.target.value })}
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
                  value={editForm.salesChannel}
                  onChange={(e) => setEditForm({ ...editForm, salesChannel: e.target.value })}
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
                  value={editForm.accountStatus}
                  onChange={(e) => setEditForm({ ...editForm, accountStatus: e.target.value })}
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

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                経由代理店・商社
              </label>
              <select
                value={editForm.distributorAccountId}
                onChange={(e) => setEditForm({ ...editForm, distributorAccountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">なし</option>
                {allAccounts
                  .filter((a) => a.id !== account.id)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">担当 REP</label>
              <select
                value={editForm.repAccountId}
                onChange={(e) => setEditForm({ ...editForm, repAccountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">なし</option>
                {allAccounts
                  .filter((a) => a.id !== account.id)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">EMS先</label>
              <select
                value={editForm.emsAccountId}
                onChange={(e) => setEditForm({ ...editForm, emsAccountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">なし</option>
                {allAccounts
                  .filter((a) => a.id !== account.id)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                親グループ取引先
              </label>
              <select
                value={editForm.parentAccountId}
                onChange={(e) => setEditForm({ ...editForm, parentAccountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">なし</option>
                {allAccounts
                  .filter((a) => a.id !== account.id)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">業種</label>
              <input
                value={editForm.industry}
                onChange={(e) => setEditForm({ ...editForm, industry: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">所在国</label>
              <input
                value={editForm.country}
                onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">標準取引通貨</label>
              <select
                value={editForm.currency}
                onChange={(e) => setEditForm({ ...editForm, currency: e.target.value })}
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
                value={editForm.rank}
                onChange={(e) => setEditForm({ ...editForm, rank: e.target.value })}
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
                value={editForm.monthlyVisitTarget}
                onChange={(e) => setEditForm({ ...editForm, monthlyVisitTarget: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">主幹担当</label>
              <select
                value={editForm.ownerId}
                onChange={(e) => setEditForm({ ...editForm, ownerId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">未設定</option>
                {allUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">電話番号</label>
              <input
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">Webサイト</label>
              <input
                value={editForm.website}
                onChange={(e) => setEditForm({ ...editForm, website: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">住所</label>
              <input
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">概要・メモ</label>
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

      {/* Create / Edit Contact Modal */}
      <Modal
        open={contactModalOpen}
        onClose={() => {
          setContactModalOpen(false);
          setEditingContact(null);
        }}
        title={editingContact ? '取引先責任者の編集' : '取引先責任者の追加'}
      >
        <form onSubmit={handleSaveContact} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">姓 *</label>
              <input
                required
                value={contactForm.lastName}
                onChange={(e) => setContactForm({ ...contactForm, lastName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">名</label>
              <input
                value={contactForm.firstName}
                onChange={(e) => setContactForm({ ...contactForm, firstName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">部署</label>
              <input
                value={contactForm.department}
                onChange={(e) => setContactForm({ ...contactForm, department: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">役職</label>
              <input
                value={contactForm.title}
                onChange={(e) => setContactForm({ ...contactForm, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">メール</label>
              <input
                type="email"
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">電話</label>
              <input
                value={contactForm.phone}
                onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">メモ</label>
              <textarea
                rows={2}
                value={contactForm.notes}
                onChange={(e) => setContactForm({ ...contactForm, notes: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <input
                id="accContactIsKeyPerson"
                type="checkbox"
                checked={contactForm.isKeyPerson}
                onChange={(e) => setContactForm({ ...contactForm, isKeyPerson: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-[#0b5cab]"
              />
              <label htmlFor="accContactIsKeyPerson" className="text-sm text-slate-700">
                決裁者・キーマンとしてマーク（★）
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setContactModalOpen(false);
                setEditingContact(null);
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-medium text-white hover:bg-[#084887]"
            >
              {editingContact ? '保存する' : '追加する'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create / Edit Folder Modal */}
      <Modal
        open={folderModalOpen}
        onClose={() => {
          setFolderModalOpen(false);
          setEditingFolder(null);
        }}
        title={
          editingFolder
            ? `フォルダを編集（${editingFolder.name}）`
            : `フォルダを作成（${account.name}）`
        }
      >
        <form onSubmit={handleSaveFolder} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">フォルダ名 *</label>
            <input
              required
              placeholder="例: 次世代EV計画 / 量産フェーズ / 2027年度案件 など"
              value={folderForm.name}
              onChange={(e) => setFolderForm({ ...folderForm, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              親フォルダ（階層配置・任意）
            </label>
            <select
              value={folderForm.parentProjectId}
              onChange={(e) => setFolderForm({ ...folderForm, parentProjectId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
            >
              <option value="">最上位（取引先の直下）</option>
              {editableParentOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.indentLabel}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">ステータス</label>
              <select
                value={folderForm.status}
                onChange={(e) => setFolderForm({ ...folderForm, status: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              >
                {PROJECT_STATUSES.map((ps) => (
                  <option key={ps.key} value={ps.key}>
                    {ps.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                対象期間・時期（任意）
              </label>
              <input
                placeholder="例: 2026Q4〜2027Q4"
                value={folderForm.targetPeriod}
                onChange={(e) => setFolderForm({ ...folderForm, targetPeriod: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">メモ（任意）</label>
            <textarea
              rows={2}
              value={folderForm.description}
              onChange={(e) => setFolderForm({ ...folderForm, description: e.target.value })}
              placeholder="フォルダの概要や対象部門などをメモ..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setFolderModalOpen(false);
                setEditingFolder(null);
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-medium text-white hover:bg-[#084887]"
            >
              {editingFolder ? '変更を保存' : 'フォルダを作成'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Add Opportunity Modal (Folder Optional) */}
      <Modal
        open={oppModalOpen}
        onClose={() => setOppModalOpen(false)}
        title={`商談を追加（${account.name}）`}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreateOpp} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">商談名 *</label>
            <input
              required
              placeholder="例: 量産立上げ技術サポート契約"
              value={newOppForm.name}
              onChange={(e) => setNewOppForm({ ...newOppForm, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
            />
          </div>
          {folders.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                所属フォルダ（任意）
              </label>
              <select
                value={newOppForm.projectId}
                onChange={(e) => setNewOppForm({ ...newOppForm, projectId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5cab] focus:outline-none"
              >
                <option value="">フォルダに入れない（取引先直下）</option>
                {flatFolderOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.indentLabel}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">事業区分</label>
              <select
                value={newOppForm.businessCategory}
                onChange={(e) =>
                  setNewOppForm({ ...newOppForm, businessCategory: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                {BUSINESS_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">取引形態</label>
              <select
                value={newOppForm.dealType}
                onChange={(e) => setNewOppForm({ ...newOppForm, dealType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                {DEAL_TYPES.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">新規/既存</label>
              <select
                value={newOppForm.salesType}
                onChange={(e) => setNewOppForm({ ...newOppForm, salesType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                {SALES_TYPES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">ステージ</label>
              <select
                value={newOppForm.stage}
                onChange={(e) => setNewOppForm({ ...newOppForm, stage: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              >
                {OPPORTUNITY_STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">見込金額 / 通貨</label>
              <div className="flex gap-1">
                <select
                  aria-label="通貨"
                  value={newOppForm.currency}
                  onChange={(e) => setNewOppForm({ ...newOppForm, currency: e.target.value })}
                  className="w-20 shrink-0 rounded-lg border border-slate-300 px-1.5 py-2 text-xs"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={newOppForm.amount}
                  onChange={(e) => setNewOppForm({ ...newOppForm, amount: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">完了予定日</label>
              <input
                type="date"
                value={newOppForm.closeDate}
                onChange={(e) => setNewOppForm({ ...newOppForm, closeDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOppModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-medium text-white hover:bg-[#084887]"
            >
              商談を追加する
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
