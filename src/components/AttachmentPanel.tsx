'use client';

import React, { useState } from 'react';
import { Paperclip, Upload, Download, Trash2, FileText, Loader2 } from 'lucide-react';
import { formatDate, formatFileSize } from '@/lib/constants';
import { useAuth } from './AuthContext';

export interface AttachmentItem {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: string;
  uploadedById?: string | null;
  uploadedBy?: { id: string; name: string } | null;
}

interface AttachmentPanelProps {
  attachments: AttachmentItem[];
  accountId?: string;
  opportunityId?: string;
  activityId?: string;
  onChanged: () => void;
  title?: string;
}

export function AttachmentPanel({
  attachments,
  accountId,
  opportunityId,
  activityId,
  onChanged,
  title = '商談資料・添付ファイル',
}: AttachmentPanelProps) {
  const { user, canDelete } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');

  const handleUploadFiles = async (files: FileList | File[] | null) => {
    const fileList = files ? Array.from(files) : [];
    if (fileList.length === 0) return;
    setUploading(true);
    setError('');
    try {
      for (const file of fileList) {
        const fd = new FormData();
        fd.append('file', file);
        if (accountId) fd.append('accountId', accountId);
        if (opportunityId) fd.append('opportunityId', opportunityId);
        if (activityId) fd.append('activityId', activityId);

        const res = await fetch('/api/attachments', {
          method: 'POST',
          body: fd,
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error || `アップロードに失敗しました (${file.name})`);
          break;
        }
      }
      onChanged();
    } finally {
      setUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploading) {
      e.dataTransfer.dropEffect = 'copy';
      if (!isDragging) setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (uploading) return;
    const droppedFiles = e.dataTransfer.files;
    if (droppedFiles && droppedFiles.length > 0) {
      handleUploadFiles(droppedFiles);
    }
  };

  const handleDelete = async (att: AttachmentItem) => {
    if (!confirm(`添付ファイル「${att.fileName}」を削除しますか？`)) return;
    const res = await fetch(`/api/attachments/${att.id}`, { method: 'DELETE' });
    if (res.ok) {
      onChanged();
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error || '削除に失敗しました');
    }
  };

  return (
    <section
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`rounded-xl border bg-white p-5 shadow-xs space-y-3 transition-all ${
        isDragging ? 'border-[#0b5cab] ring-2 ring-[#0b5cab]/30 bg-sky-50/30' : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <Paperclip className="h-4 w-4 text-[#0b5cab]" />
          {title} ({attachments.length})
        </h2>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#0b5cab]/30 bg-blue-50/70 px-3 py-1.5 text-xs font-medium text-[#0b5cab] hover:bg-blue-100">
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          {uploading ? 'アップロード中...' : '資料をアップロード'}
          <input
            type="file"
            multiple
            disabled={uploading}
            onChange={(e) => {
              handleUploadFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
        </label>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Drag & Drop Zone */}
      <label
        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-4 text-center transition-colors ${
          isDragging
            ? 'border-[#0b5cab] bg-sky-50 text-[#0b5cab]'
            : 'border-slate-200 bg-slate-50/60 text-slate-500 hover:border-[#0b5cab]/60 hover:bg-blue-50/30'
        }`}
      >
        {uploading ? (
          <Loader2 className="h-5 w-5 animate-spin text-[#0b5cab]" />
        ) : (
          <Upload
            className={`h-5 w-5 ${isDragging ? 'text-[#0b5cab]' : 'text-slate-400'}`}
          />
        )}
        <span className="mt-1.5 text-xs font-medium text-slate-700">
          {uploading
            ? 'アップロード中...'
            : isDragging
            ? 'ここにドロップしてアップロード'
            : 'ファイルをここにドラッグ＆ドロップ、またはクリックして選択'}
        </span>
        <span className="mt-0.5 text-[11px] text-slate-400">
          提案資料・仕様書・見積PDF・議事録などを複数同時アップロード可能（最大20MB/ファイル）
        </span>
        <input
          type="file"
          multiple
          disabled={uploading}
          onChange={(e) => {
            handleUploadFiles(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
      </label>

      {attachments.length > 0 && (
        <div className="divide-y divide-slate-100 rounded-lg border border-slate-100">
          {attachments.map((att) => {
            const allowDel = canDelete || (user && att.uploadedById === user.id);
            return (
              <div
                key={att.id}
                className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-slate-50/70"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                  <div className="min-w-0">
                    <a
                      href={`/api/attachments/${att.id}/download?inline=1`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block truncate font-medium text-slate-800 hover:text-[#0b5cab] hover:underline"
                    >
                      {att.fileName}
                    </a>
                    <div className="text-[11px] text-slate-400">
                      {formatFileSize(att.size)} ・ {formatDate(att.createdAt)}
                      {att.uploadedBy ? ` ・ ${att.uploadedBy.name}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={`/api/attachments/${att.id}/download`}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0b5cab]"
                    title="ダウンロード"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                  {allowDel && (
                    <button
                      type="button"
                      onClick={() => handleDelete(att)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="削除"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
