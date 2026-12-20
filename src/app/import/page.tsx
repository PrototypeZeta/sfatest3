'use client';

import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, Download, CheckCircle2, FileSpreadsheet } from 'lucide-react';

type TargetObject = 'accounts' | 'leads' | 'products';

interface FieldDef {
  key: string;
  label: string;
  required?: boolean;
  aliases: string[];
}

const TARGET_SCHEMAS: Record<TargetObject, { label: string; fields: FieldDef[]; sampleCsv: string }> =
  {
    accounts: {
      label: '取引先 (Accounts)',
      fields: [
        { key: 'code', label: '取引先コード', aliases: ['code', 'コード', '取引先コード'] },
        { key: 'name', label: '取引先名', required: true, aliases: ['name', '取引先名', '会社名'] },
        { key: 'nameEn', label: '英語表記', aliases: ['nameen', '英語', 'english'] },
        { key: 'industry', label: '業種', aliases: ['industry', '業種'] },
        { key: 'rank', label: 'ランク (S/A/B/C)', aliases: ['rank', 'ランク'] },
        { key: 'phone', label: '電話番号', aliases: ['phone', 'tel', '電話', '電話番号'] },
        { key: 'address', label: '住所', aliases: ['address', '住所'] },
      ],
      sampleCsv:
        '取引先コード,取引先名,英語表記,業種,ランク,電話番号,住所\nACC-2001,株式会社ネクスト製造,Next Mfg Inc.,製造業,A,03-1111-2222,東京都品川区1-2-3\nACC-2002,株式会社クラウド商事,Cloud Trading Ltd.,IT・商社,B,06-3333-4444,大阪府大阪市2-3-4',
    },
    leads: {
      label: 'リード (Leads)',
      fields: [
        { key: 'company', label: '会社名', required: true, aliases: ['company', '会社名', '企業名'] },
        { key: 'lastName', label: '姓', required: true, aliases: ['lastname', '姓', '苗字'] },
        { key: 'firstName', label: '名', aliases: ['firstname', '名'] },
        { key: 'title', label: '役職', aliases: ['title', '役職'] },
        { key: 'email', label: 'メール', aliases: ['email', 'mail', 'メール'] },
        { key: 'phone', label: '電話', aliases: ['phone', 'tel', '電話'] },
        { key: 'industry', label: '業種', aliases: ['industry', '業種'] },
        { key: 'estimatedAmount', label: '見込金額', aliases: ['amount', '見込金額', '金額'] },
      ],
      sampleCsv:
        '会社名,姓,名,役職,メール,電話,業種,見込金額\n株式会社テックフロンティア,木村,太郎,開発部長,t.kimura@tech-f.example.jp,03-9999-0001,ソフトウェア,9000000',
    },
    products: {
      label: '製品マスタ (Products)',
      fields: [
        { key: 'code', label: '製品コード', aliases: ['code', '製品コード', '品番'] },
        { key: 'name', label: '製品名', required: true, aliases: ['name', '製品名', '品名'] },
        { key: 'category', label: 'カテゴリ', aliases: ['category', 'カテゴリ', '種別'] },
        { key: 'series', label: 'シリーズ', aliases: ['series', 'シリーズ'] },
        { key: 'unitPrice', label: '標準単価', aliases: ['price', 'unitprice', '単価', '標準単価'] },
        { key: 'unit', label: '単位', aliases: ['unit', '単位'] },
        { key: 'specSummary', label: 'スペック概要', aliases: ['spec', 'スペック', '仕様'] },
      ],
      sampleCsv:
        '製品コード,製品名,カテゴリ,シリーズ,標準単価,単位,スペック概要\nPRD-400,高効率インバータユニット,産業機器,INV-Z,180000,台,定格400V / 変換効率98.5%',
    },
  };

export default function ImportPage() {
  const [target, setTarget] = useState<TargetObject>('accounts');
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Array<Record<string, unknown>>>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState('');
  const [result, setResult] = useState<{ createdCount: number; skippedCount: number } | null>(null);

  const schema = TARGET_SCHEMAS[target];

  const autoMapHeaders = (cols: string[], tgt: TargetObject) => {
    const nextMap: Record<string, string> = {};
    for (const f of TARGET_SCHEMAS[tgt].fields) {
      const matched = cols.find((c) => {
        const norm = c.trim().toLowerCase();
        return f.aliases.some((a) => norm === a || norm.includes(a));
      });
      if (matched) nextMap[f.key] = matched;
    }
    setMapping(nextMap);
  };

  const processFile = async (file: File) => {
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      setFileError('Excel (.xlsx / .xls) または CSV (.csv) ファイルを選択・ドロップしてください');
      return;
    }
    setFileError('');
    setFileName(file.name);
    setResult(null);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
      if (json.length > 0) {
        const cols = Object.keys(json[0]);
        setHeaders(cols);
        setRawRows(json);
        autoMapHeaders(cols, target);
      } else {
        setFileError('データ行が見つかりませんでした（1行目をヘッダー行にしてください）');
      }
    } catch {
      setFileError('ファイルの読み込みに失敗しました。破損していないかご確認ください。');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processFile(file);
  };

  const handleTargetChange = (next: TargetObject) => {
    setTarget(next);
    setResult(null);
    if (headers.length > 0) {
      autoMapHeaders(headers, next);
    }
  };

  const handleDownloadTemplate = () => {
    const csv = '\uFEFF' + schema.sampleCsv;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zeta_sfa_${target}_template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    setImporting(true);
    setResult(null);
    try {
      const mappedRows = rawRows.map((row) => {
        const obj: Record<string, string> = {};
        for (const f of schema.fields) {
          const col = mapping[f.key];
          if (col && row[col] !== undefined) {
            obj[f.key] = String(row[col]);
          }
        }
        return obj;
      });

      const res = await fetch('/api/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target, rows: mappedRows }),
      });
      if (res.ok) {
        setResult(await res.json());
      }
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Excel / CSV データ一括インポート
          </h1>
          <p className="text-sm text-slate-500">
            スプレッドシートを読み込み、列マッピングを確認して一括登録できます
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          テンプレートCSVを入手
        </button>
      </div>

      {/* Step 1: Select Target & Upload */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 mr-2">1. 取込先オブジェクト:</span>
          {(['accounts', 'leads', 'products'] as TargetObject[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => handleTargetChange(t)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                target === t
                  ? 'bg-[#0b5cab] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {TARGET_SCHEMAS[t].label}
            </button>
          ))}
        </div>

        <label
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'copy';
            if (!isDragging) setIsDragging(true);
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
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) processFile(dropped);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 transition-all ${
            isDragging
              ? 'border-[#0b5cab] bg-sky-50 ring-2 ring-[#0b5cab]/30'
              : 'border-slate-300 bg-slate-50/70 hover:border-[#0b5cab] hover:bg-blue-50/30'
          }`}
        >
          <FileSpreadsheet className="h-8 w-8 text-[#0b5cab]" />
          <span className="mt-2 text-sm font-medium text-slate-800">
            {isDragging
              ? 'ここにドロップして読み込み'
              : fileName
              ? `選択中: ${fileName} (${rawRows.length} 行) — 別ファイルをドロップして差し替え可能`
              : 'Excel (.xlsx / .xls) または CSV をドラッグ＆ドロップ、またはクリックして選択'}
          </span>
          <span className="mt-1 text-xs text-slate-400">
            1行目をヘッダー行として自動解析・列マッピングを行います
          </span>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {fileError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {fileError}
          </div>
        )}
      </div>

      {/* Step 2: Column Mapping */}
      {headers.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">2. 列マッピング設定</h2>
            <button
              type="button"
              disabled={importing}
              onClick={handleImport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b5cab] px-4 py-2 text-sm font-medium text-white hover:bg-[#084887] disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {importing ? 'インポート実行中...' : `${rawRows.length} 件を一括登録`}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {schema.fields.map((f) => (
              <div key={f.key} className="rounded-lg border border-slate-200 p-3">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {f.label} {f.required && <span className="text-rose-600">*</span>}
                </label>
                <select
                  value={mapping[f.key] || ''}
                  onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value })}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">（マッピングしない）</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          {result && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              インポート完了：<strong>{result.createdCount} 件</strong> を登録しました（スキップ:{' '}
              {result.skippedCount} 件）
            </div>
          )}

          {/* Preview */}
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-500">
              プレビュー（先頭5行）
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    {headers.map((h) => (
                      <th key={h} className="px-3 py-2 font-medium whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rawRows.slice(0, 5).map((row, i) => (
                    <tr key={i}>
                      {headers.map((h) => (
                        <td key={h} className="px-3 py-2 text-slate-700 whitespace-nowrap">
                          {String(row[h] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
