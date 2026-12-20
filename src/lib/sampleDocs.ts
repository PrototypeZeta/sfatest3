export interface SampleDocMeta {
  id: string;
  sourceFile: string;
  downloadName: string;
  mimeType: string;
  format: 'DOCX' | 'XLSX' | 'PDF' | 'PNG';
  size: string;
  title: string;
  description: string;
  highlight?: string;
}

export const SAMPLE_DOC_MAP: Record<string, SampleDocMeta> = {
  '10': {
    id: '10',
    sourceFile: '10_card_01_apex_existing.png',
    downloadName: '10_サンプル名刺_01_既存取引先マッチ確認用.png',
    mimeType: 'image/png',
    format: 'PNG',
    size: '51 KB',
    title: '名刺①：アペックス・モビリティ（既存取引先マッチ用）',
    description:
      '既に登録済みの取引先と自動一致し、会社を重複作成せずに新しい担当者（森田部長）だけ追加される挙動を確認できます。',
    highlight: '重複防止デモにおすすめ',
  },
  '11': {
    id: '11',
    sourceFile: '11_card_02_aoba_new.png',
    downloadName: '11_サンプル名刺_02_新規取引先登録用.png',
    mimeType: 'image/png',
    format: 'PNG',
    size: '56 KB',
    title: '名刺②：青葉精密エンジニアリング（新規取引先＋担当者同時登録）',
    description:
      '未登録の会社名刺。取引先と顧客担当者（藤本室長）をワンクリックで同時作成し、名刺画像も添付保存できます。',
    highlight: '新規同時登録デモ用',
  },
  '12': {
    id: '12',
    sourceFile: '12_card_03_pacific_english.png',
    downloadName: '12_サンプル名刺_03_英語名刺グローバル顧客用.png',
    mimeType: 'image/png',
    format: 'PNG',
    size: '47 KB',
    title: '名刺③：Pacific Robotics Systems（英語名刺）',
    description:
      '海外顧客の英語名刺。英語社名・VP役職・海外電話番号・住所の自動読み取りテストに使えます。',
  },
  '01': {
    id: '01',
    sourceFile: '01_minutes_mass_prod_missing.docx',
    downloadName: '01_議事録_量産化案件_必須項目抜けあり.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    format: 'DOCX',
    size: '37 KB',
    title: 'Word議事録：量産化案件（必須項目抜けあり）',
    description:
      '面談者や次回予定日があえて抜けた議事録。自動入力後に「未入力の必須項目が赤枠ハイライト」される挙動を確認できます。',
    highlight: '赤枠アラート確認におすすめ',
  },
  '02': {
    id: '02',
    sourceFile: '02_minutes_visit_complete.docx',
    downloadName: '02_議事録_訪問商談_全項目完備.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    format: 'DOCX',
    size: '37 KB',
    title: 'Word議事録：訪問商談（全項目完備）',
    description:
      '実施日・取引先・面談者・同行者・次回予定日まで全項目が記載済み。ワンクリックで全項目が自動補完されるデモに最適です。',
    highlight: 'フル自動入力確認におすすめ',
  },
  '03': {
    id: '03',
    sourceFile: '03_minutes_new_call_partial.docx',
    downloadName: '03_議事録_新規電話ヒアリング_要補完.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    format: 'DOCX',
    size: '37 KB',
    title: 'Word議事録：新規電話ヒアリング（要補完）',
    description:
      '電話ヒアリングの簡易メモ形式。種別「電話」の自動判定と不足項目の手動補完フローを確認できます。',
  },
  '09': {
    id: '09',
    sourceFile: '09_activity_sheet_excel.xlsx',
    downloadName: '09_商談記録シート_Excel入力用.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    format: 'XLSX',
    size: '5.9 KB',
    title: 'Excel 商談記録シート（ExcelからのAI自動入力用）',
    description:
      '現場でよくあるExcel報告書フォーマット。そのまま「活動履歴」のAIアップロードへ入れると各項目を自動読み取りします。',
    highlight: 'Excel自動読取デモ用',
  },
  '06': {
    id: '06',
    sourceFile: '06_import_accounts.xlsx',
    downloadName: '06_取引先一括インポート用.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    format: 'XLSX',
    size: '5.8 KB',
    title: '取引先（Accounts）一括インポート用Excel',
    description:
      '取引先コード・取引先名・英語表記・業種・ランク・電話番号・住所を含むサンプル顧客データ。',
  },
  '07': {
    id: '07',
    sourceFile: '07_import_leads.xlsx',
    downloadName: '07_リード一括インポート用.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    format: 'XLSX',
    size: '5.8 KB',
    title: 'リード（Leads）一括インポート用Excel',
    description:
      '展示会・Web問合せ等の見込顧客リスト。取り込み後にリード画面からワンクリックで商談化できます。',
  },
  '08': {
    id: '08',
    sourceFile: '08_import_products.xlsx',
    downloadName: '08_製品マスタ一括インポート用.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    format: 'XLSX',
    size: '5.9 KB',
    title: '製品マスタ（Products）一括インポート用Excel',
    description:
      '製品コード・製品名・カテゴリ・シリーズ・標準単価・スペック概要を含む製品カタログ用データ。',
  },
  '04': {
    id: '04',
    sourceFile: '04_proposal_ev_power_unit.pdf',
    downloadName: '04_商談提案書_次世代EVパワーユニット.pdf',
    mimeType: 'application/pdf',
    format: 'PDF',
    size: '4.1 KB',
    title: '商談提案書PDF：次世代EVパワーユニット',
    description:
      '提案書サンプルPDF。商談詳細ページの「商談資料・添付ファイル」にアップロードしてブラウザ内プレビューを試せます。',
  },
  '05': {
    id: '05',
    sourceFile: '05_quote_horizon_energy.pdf',
    downloadName: '05_御見積書_ホライズンエナジー様.pdf',
    mimeType: 'application/pdf',
    format: 'PDF',
    size: '3.8 KB',
    title: '御見積書PDF：ホライズン・エナジー様向け',
    description:
      '見積書サンプルPDF。商談や取引先レコードに添付し、セキュアなダウンロード動作を確認できます。',
  },
};
