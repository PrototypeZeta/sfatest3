'use client';

import React from 'react';
import Link from 'next/link';
import {
  Download,
  FileText,
  FileSpreadsheet,
  FileType,
  Sparkles,
  Upload,
  Paperclip,
  ArrowUpRight,
  FlaskConical,
  ExternalLink,
  Camera,
  Image as ImageIcon,
} from 'lucide-react';
import { SAMPLE_DOC_MAP, SampleDocMeta } from '@/lib/sampleDocs';

interface SampleGroup {
  key: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  targetHref: string;
  targetLabel: string;
  docIds: string[];
}

const SAMPLE_GROUPS: SampleGroup[] = [
  {
    key: 'business-cards',
    title: '名刺スキャン AI自動登録テスト用（画像）',
    subtitle:
      '「取引先」「取引先責任者」「リード」画面の「名刺スキャン登録」ボタンへアップロードすると、会社情報と個人情報を自動抽出します',
    icon: Camera,
    targetHref: '/accounts',
    targetLabel: '取引先（名刺スキャン）を開く',
    docIds: ['10', '11', '12'],
  },
  {
    key: 'ai-activity',
    title: 'AI 商談記録・自動入力テスト用',
    subtitle:
      '「活動履歴」画面のAIドキュメント解析へアップロードすると、取引先・商談・件名・日時・詳細レポートが自動入力されます',
    icon: Sparkles,
    targetHref: '/activities',
    targetLabel: '活動履歴（AI登録）を開く',
    docIds: ['01', '02', '03', '09'],
  },
  {
    key: 'bulk-import',
    title: 'Excel / CSV 一括インポート専用データ',
    subtitle:
      '「データ取込 (Excel/CSV)」画面で対象オブジェクトを選び、以下のExcelファイルを読み込むと列が自動マッピングされて一括登録できます',
    icon: Upload,
    targetHref: '/import',
    targetLabel: 'データ取込画面を開く',
    docIds: ['06', '07', '08'],
  },
  {
    key: 'attachments',
    title: '商談資料・添付ファイルテスト用（PDF）',
    subtitle:
      '商談詳細・取引先詳細・活動履歴の「資料アップロード」からVercel Blob（Privateストレージ）へ保存・プレビュー確認ができます',
    icon: Paperclip,
    targetHref: '/opportunities',
    targetLabel: '商談一覧を開く',
    docIds: ['04', '05'],
  },
];

function FormatBadge({ format }: { format: SampleDocMeta['format'] }) {
  if (format === 'DOCX') {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#0b5cab] border border-blue-200">
        <FileText className="h-3 w-3" />
        Word (.docx)
      </span>
    );
  }
  if (format === 'XLSX') {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
        <FileSpreadsheet className="h-3 w-3" />
        Excel (.xlsx)
      </span>
    );
  }
  if (format === 'PNG') {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 border border-violet-200">
        <ImageIcon className="h-3 w-3" />
        画像 (.png)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 border border-rose-200">
      <FileType className="h-3 w-3" />
      PDF (.pdf)
    </span>
  );
}

export default function SamplesPage() {
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              サンプルドキュメント配布
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              <FlaskConical className="h-3.5 w-3.5" />
              テスト・デモ専用
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Zeta SFAのAI商談記録抽出・Excel一括インポート・資料添付機能をすぐに試せるテスト用ファイルをダウンロードできます
          </p>
        </div>
      </div>

      {/* Notice Banner */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 leading-relaxed">
        <span className="font-bold">テスト用途のご案内：</span>
        このページに掲載しているファイルはすべて架空のデモデータです。ダウンロードしたファイルはそのまま「活動履歴（AI登録）」「データ取込」「商談詳細の添付資料」へアップロードして動作確認にご利用ください。
      </div>

      {/* Groups */}
      <div className="space-y-6">
        {SAMPLE_GROUPS.map((group) => {
          const GroupIcon = group.icon;
          const docs = group.docIds
            .map((id) => SAMPLE_DOC_MAP[id])
            .filter((d): d is SampleDocMeta => Boolean(d));
          return (
            <section
              key={group.key}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0b5cab]/10 text-[#0b5cab]">
                    <GroupIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">{group.title}</h2>
                    <p className="mt-0.5 text-xs text-slate-500">{group.subtitle}</p>
                  </div>
                </div>
                <Link
                  href={group.targetHref}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-[#0b5cab] hover:bg-sky-100 shrink-0"
                >
                  {group.targetLabel}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {docs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/50 p-4 hover:border-slate-300 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <FormatBadge format={doc.format} />
                          {doc.highlight && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              {doc.highlight}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-slate-400">{doc.size}</span>
                      </div>
                      {doc.format === 'PNG' && (
                        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`/demo-files/${doc.sourceFile}`}
                            alt={doc.title}
                            className="h-32 w-full object-contain bg-slate-50"
                          />
                        </div>
                      )}
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">{doc.title}</h3>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400 break-all">
                          {doc.downloadName}
                        </p>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{doc.description}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={`/api/samples/${doc.id}`}
                        download={doc.downloadName}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#084887]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        ダウンロード
                      </a>
                      {(doc.format === 'PDF' || doc.format === 'PNG') && (
                        <a
                          href={`/api/samples/${doc.id}?inline=1`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          ブラウザで確認
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
