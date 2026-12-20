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

interface SampleDoc {
  id: string;
  downloadName: string;
  href: string;
  format: 'DOCX' | 'XLSX' | 'PDF' | 'PNG';
  size: string;
  title: string;
  description: string;
  highlight?: string;
}

interface SampleGroup {
  key: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  targetHref: string;
  targetLabel: string;
  docs: SampleDoc[];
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
    docs: [
      {
        id: '10',
        downloadName: '10_サンプル名刺_01_既存取引先マッチ確認用.png',
        href: '/demo-files/10_card_01_apex_existing.png',
        format: 'PNG',
        size: '51 KB',
        title: '名刺①：アペックス・モビリティ（既存取引先マッチ用）',
        description:
          '既に登録済みの取引先と自動一致し、会社を重複作成せずに新しい担当者（森田部長）だけ追加される挙動を確認できます。',
        highlight: '重複防止デモにおすすめ',
      },
      {
        id: '11',
        downloadName: '11_サンプル名刺_02_新規取引先登録用.png',
        href: '/demo-files/11_card_02_aoba_new.png',
        format: 'PNG',
        size: '56 KB',
        title: '名刺②：青葉精密エンジニアリング（新規取引先＋担当者同時登録）',
        description:
          '未登録の会社名刺。取引先と顧客担当者（藤本室長）をワンクリックで同時作成し、名刺画像も添付保存できます。',
        highlight: '新規同時登録デモ用',
      },
      {
        id: '12',
        downloadName: '12_サンプル名刺_03_英語名刺グローバル顧客用.png',
        href: '/demo-files/12_card_03_pacific_english.png',
        format: 'PNG',
        size: '47 KB',
        title: '名刺③：Pacific Robotics Systems（英語名刺）',
        description:
          '海外顧客の英語名刺。英語社名・VP役職・海外電話番号・住所の自動読み取りテストに使えます。',
      },
    ],
  },
  {
    key: 'ai-activity',
    title: 'AI 商談記録・自動入力テスト用',
    subtitle:
      '「活動履歴」画面のAIドキュメント解析へアップロードすると、取引先・商談・件名・日時・詳細レポートが自動入力されます',
    icon: Sparkles,
    targetHref: '/activities',
    targetLabel: '活動履歴（AI登録）を開く',
    docs: [
      {
        id: '01',
        downloadName: '01_議事録_量産化案件_必須項目抜けあり.docx',
        href: '/demo-files/01_minutes_mass_prod_missing.docx',
        format: 'DOCX',
        size: '37 KB',
        title: 'Word議事録：量産化案件（必須項目抜けあり）',
        description:
          '面談者や次回予定日があえて抜けた議事録。自動入力後に「未入力の必須項目が赤枠ハイライト」される挙動を確認できます。',
        highlight: '赤枠アラート確認におすすめ',
      },
      {
        id: '02',
        downloadName: '02_議事録_訪問商談_全項目完備.docx',
        href: '/demo-files/02_minutes_visit_complete.docx',
        format: 'DOCX',
        size: '37 KB',
        title: 'Word議事録：訪問商談（全項目完備）',
        description:
          '実施日・取引先・面談者・同行者・次回予定日まで全項目が記載済み。ワンクリックで全項目が自動補完されるデモに最適です。',
        highlight: 'フル自動入力確認におすすめ',
      },
      {
        id: '03',
        downloadName: '03_議事録_新規電話ヒアリング_要補完.docx',
        href: '/demo-files/03_minutes_new_call_partial.docx',
        format: 'DOCX',
        size: '37 KB',
        title: 'Word議事録：新規電話ヒアリング（要補完）',
        description:
          '電話ヒアリングの簡易メモ形式。種別「電話」の自動判定と不足項目の手動補完フローを確認できます。',
      },
      {
        id: '09',
        downloadName: '09_商談記録シート_Excel入力用.xlsx',
        href: '/demo-files/09_activity_sheet_excel.xlsx',
        format: 'XLSX',
        size: '5.9 KB',
        title: 'Excel 商談記録シート（ExcelからのAI自動入力用）',
        description:
          '現場でよくあるExcel報告書フォーマット。そのまま「活動履歴」のAIアップロードへ入れると各項目を自動読み取りします。',
        highlight: 'Excel自動読取デモ用',
      },
    ],
  },
  {
    key: 'bulk-import',
    title: 'Excel / CSV 一括インポート専用データ',
    subtitle:
      '「データ取込 (Excel/CSV)」画面で対象オブジェクトを選び、以下のExcelファイルを読み込むと列が自動マッピングされて一括登録できます',
    icon: Upload,
    targetHref: '/import',
    targetLabel: 'データ取込画面を開く',
    docs: [
      {
        id: '06',
        downloadName: '06_取引先一括インポート用.xlsx',
        href: '/demo-files/06_import_accounts.xlsx',
        format: 'XLSX',
        size: '5.8 KB',
        title: '取引先（Accounts）一括インポート用Excel',
        description:
          '取引先コード・取引先名・英語表記・業種・ランク・電話番号・住所を含むサンプル顧客データ。',
      },
      {
        id: '07',
        downloadName: '07_リード一括インポート用.xlsx',
        href: '/demo-files/07_import_leads.xlsx',
        format: 'XLSX',
        size: '5.8 KB',
        title: 'リード（Leads）一括インポート用Excel',
        description:
          '展示会・Web問合せ等の見込顧客リスト。取り込み後にリード画面からワンクリックで商談化できます。',
      },
      {
        id: '08',
        downloadName: '08_製品マスタ一括インポート用.xlsx',
        href: '/demo-files/08_import_products.xlsx',
        format: 'XLSX',
        size: '5.9 KB',
        title: '製品マスタ（Products）一括インポート用Excel',
        description:
          '製品コード・製品名・カテゴリ・シリーズ・標準単価・スペック概要を含む製品カタログ用データ。',
      },
    ],
  },
  {
    key: 'attachments',
    title: '商談資料・添付ファイルテスト用（PDF）',
    subtitle:
      '商談詳細・取引先詳細・活動履歴の「資料アップロード」からVercel Blob（Privateストレージ）へ保存・プレビュー確認ができます',
    icon: Paperclip,
    targetHref: '/opportunities',
    targetLabel: '商談一覧を開く',
    docs: [
      {
        id: '04',
        downloadName: '04_商談提案書_次世代EVパワーユニット.pdf',
        href: '/demo-files/04_proposal_ev_power_unit.pdf',
        format: 'PDF',
        size: '4.1 KB',
        title: '商談提案書PDF：次世代EVパワーユニット',
        description:
          '提案書サンプルPDF。商談詳細ページの「商談資料・添付ファイル」にアップロードしてブラウザ内プレビューを試せます。',
      },
      {
        id: '05',
        downloadName: '05_御見積書_ホライズンエナジー様.pdf',
        href: '/demo-files/05_quote_horizon_energy.pdf',
        format: 'PDF',
        size: '3.8 KB',
        title: '御見積書PDF：ホライズン・エナジー様向け',
        description:
          '見積書サンプルPDF。商談や取引先レコードに添付し、セキュアなダウンロード動作を確認できます。',
      },
    ],
  },
];

function FormatBadge({ format }: { format: SampleDoc['format'] }) {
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
                {group.docs.map((doc) => (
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
                            src={doc.href}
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
