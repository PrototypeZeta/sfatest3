import { NextRequest, NextResponse } from 'next/server';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { prisma } from '@/lib/prisma';
import { extractGeminiText, getFastThinkingConfig, getGeminiModel } from '@/lib/gemini';

interface ExtractedActivity {
  type: 'VISIT' | 'ONLINE' | 'CALL' | 'EMAIL' | 'TASK';
  activityDate: string;
  subject: string;
  attendees: string;
  companions: string;
  nextActionDate: string;
  description: string;
  accountId: string;
  opportunityId: string;
  suggestedNextStep: string;
}

const REQUIRED_FIELDS: Array<{ key: keyof ExtractedActivity; label: string }> = [
  { key: 'subject', label: '件名' },
  { key: 'activityDate', label: '実施日' },
  { key: 'accountId', label: '取引先' },
  { key: 'attendees', label: '面談者' },
  { key: 'nextActionDate', label: '次回予定日' },
];

function normalizeDateStr(raw: string): string {
  const m = raw.match(/(\d{4})[\/\-年](\d{1,2})[\/\-月](\d{1,2})/);
  if (!m) return '';
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
}

function heuristicExtract(
  text: string,
  accounts: Array<{ id: string; name: string; nameEn: string | null }>,
  opportunities: Array<{ id: string; name: string; accountId: string }>
): ExtractedActivity {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Detect activity type
  let type: ExtractedActivity['type'] = 'VISIT';
  if (/zoom|teams|meet|web会議|オンライン|オンライン商談/i.test(text)) {
    type = 'ONLINE';
  } else if (/電話|tel|コール|架電/i.test(text)) {
    type = 'CALL';
  } else if (/メール|email|送付/i.test(text)) {
    type = 'EMAIL';
  } else if (/タスク|社内作業|準備/i.test(text)) {
    type = 'TASK';
  }

  // Extract labeled fields
  const findField = (patterns: RegExp[]) => {
    for (const line of lines) {
      for (const p of patterns) {
        const m = line.match(p);
        if (m && m[1]?.trim()) return m[1].trim();
      }
    }
    return '';
  };

  const subject =
    findField([/^(?:件名|タイトル|議題|テーマ|Subject)\s*[:：]\s*(.+)$/i]) ||
    (lines[0] && lines[0].length <= 60 ? lines[0].replace(/^#+\s*/, '') : '');

  const rawActDate = findField([/^(?:日時|実施日|訪問日|日付|Date)\s*[:：]\s*(.+)$/i]);
  const activityDate = normalizeDateStr(rawActDate);

  const rawNextDate = findField([/^(?:次回予定日|次回予定|次回アクション日|Next\s*Date)\s*[:：]\s*(.+)$/i]);
  const nextActionDate = normalizeDateStr(rawNextDate);

  const attendees = findField([/^(?:面談者|先方|先方出席者|出席者|Attendees?)\s*[:：]\s*(.+)$/i]);
  const companions = findField([/^(?:同行者|自社同行者|自社出席者|Companions?)\s*[:：]\s*(.+)$/i]);
  const suggestedNextStep = findField([
    /^(?:ネクストステップ|次回アクション|今後の予定|Next\s*Step)\s*[:：]\s*(.+)$/i,
  ]);

  // Match existing account
  let accountId = '';
  for (const acc of accounts) {
    const shortName = acc.name.replace(/株式会社|有限会社/g, '').trim();
    if (
      text.includes(acc.name) ||
      (shortName.length >= 3 && text.includes(shortName)) ||
      (acc.nameEn && text.toLowerCase().includes(acc.nameEn.toLowerCase()))
    ) {
      accountId = acc.id;
      break;
    }
  }

  // Match existing opportunity
  let opportunityId = '';
  const candidateOpps = accountId
    ? opportunities.filter((o) => o.accountId === accountId)
    : opportunities;
  for (const opp of candidateOpps) {
    if (text.includes(opp.name) || opp.name.split(/\s+/).some((w) => w.length >= 4 && text.includes(w))) {
      opportunityId = opp.id;
      if (!accountId) accountId = opp.accountId;
      break;
    }
  }

  // Build clean report summary
  const bodyLines = lines.filter(
    (l) =>
      !/^(?:件名|タイトル|日時|実施日|訪問日|日付|面談者|先方|同行者|次回予定日?|Subject|Date|Attendees?)\s*[:：]/i.test(
        l
      )
  );
  const description = (bodyLines.length > 0 ? bodyLines : lines).join('\n');

  return {
    type,
    activityDate,
    subject,
    attendees,
    companions,
    nextActionDate,
    description,
    accountId,
    opportunityId,
    suggestedNextStep,
  };
}

async function geminiExtract(
  text: string,
  accounts: Array<{ id: string; name: string }>,
  opportunities: Array<{ id: string; name: string; accountId: string }>
): Promise<ExtractedActivity | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const prompt = `あなたはBtoB営業支援システム(SFA)のAIアシスタントです。
以下の商談議事録・メモから、商談活動レコードの各項目をJSON形式で抽出してください。
文書に記載がない項目は推測で捏造せず、必ず空文字 "" を返してください（未入力の必須項目をユーザーにハイライトして入力を促すためです）。

【既存の取引先一覧】
${accounts.map((a) => `- id: "${a.id}", name: "${a.name}"`).join('\n')}

【既存の商談一覧】
${opportunities.map((o) => `- id: "${o.id}", accountId: "${o.accountId}", name: "${o.name}"`).join('\n')}

【出力JSONスキーマ】
{
  "type": "VISIT" | "ONLINE" | "CALL" | "EMAIL" | "TASK",
  "activityDate": "YYYY-MM-DD または 空文字",
  "subject": "簡潔な商談件名 または 空文字",
  "attendees": "先方面談者の氏名・役職 または 空文字",
  "companions": "自社同行者 または 空文字",
  "nextActionDate": "次回予定日 YYYY-MM-DD または 空文字",
  "description": "商談内容の簡潔で構造化された詳細レポート",
  "accountId": "一致する既存取引先のid または 空文字",
  "opportunityId": "一致する既存商談のid または 空文字",
  "suggestedNextStep": "次回の具体的なアクション案 または 空文字"
}

【商談議事録・メモ】
${text.slice(0, 12000)}`;

  const model = getGeminiModel();

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
            thinkingConfig: getFastThinkingConfig(model),
          },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const raw = extractGeminiText(data);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      type: ['VISIT', 'ONLINE', 'CALL', 'EMAIL', 'TASK'].includes(parsed.type)
        ? parsed.type
        : 'VISIT',
      activityDate: typeof parsed.activityDate === 'string' ? parsed.activityDate : '',
      subject: typeof parsed.subject === 'string' ? parsed.subject : '',
      attendees: typeof parsed.attendees === 'string' ? parsed.attendees : '',
      companions: typeof parsed.companions === 'string' ? parsed.companions : '',
      nextActionDate: typeof parsed.nextActionDate === 'string' ? parsed.nextActionDate : '',
      description: typeof parsed.description === 'string' ? parsed.description : '',
      accountId: typeof parsed.accountId === 'string' ? parsed.accountId : '',
      opportunityId: typeof parsed.opportunityId === 'string' ? parsed.opportunityId : '',
      suggestedNextStep:
        typeof parsed.suggestedNextStep === 'string' ? parsed.suggestedNextStep : '',
    };
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  let rawText = '';
  let fileName = '';

  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const textInput = formData.get('text') as string | null;

    if (file) {
      fileName = file.name;
      const lower = file.name.toLowerCase();
      const arrayBuf = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      if (lower.endsWith('.docx')) {
        const result = await mammoth.extractRawText({ buffer });
        rawText = result.value || '';
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
        const lines: string[] = [];
        for (const sheetName of workbook.SheetNames) {
          const sheet = workbook.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false });
          for (const row of rows) {
            const cells = (row || [])
              .map((c) => (c === null || c === undefined ? '' : String(c).trim()))
              .filter(Boolean);
            if (cells.length === 0) continue;
            if (cells.length === 2) {
              lines.push(`${cells[0]}: ${cells[1]}`);
            } else {
              lines.push(cells.join(' '));
            }
          }
        }
        rawText = lines.join('\n');
      } else {
        rawText = buffer.toString('utf8');
      }
    } else if (textInput) {
      rawText = textInput;
    }
  } else {
    const body = await request.json();
    rawText = body.text || '';
  }

  if (!rawText.trim()) {
    return NextResponse.json(
      { error: '解析するドキュメントまたはテキストを入力してください' },
      { status: 400 }
    );
  }

  const [accounts, opportunities] = await Promise.all([
    prisma.account.findMany({ select: { id: true, name: true, nameEn: true } }),
    prisma.opportunity.findMany({ select: { id: true, name: true, accountId: true } }),
  ]);

  let mode: 'gemini' | 'heuristic' = 'heuristic';
  let extracted = await geminiExtract(rawText, accounts, opportunities);
  if (extracted) {
    mode = 'gemini';
  } else {
    extracted = heuristicExtract(rawText, accounts, opportunities);
  }

  const filledFields = (Object.keys(extracted) as Array<keyof ExtractedActivity>).filter(
    (k) => Boolean(extracted[k] && String(extracted[k]).trim())
  );

  const missingRequiredFields = REQUIRED_FIELDS.filter(
    (f) => !extracted[f.key] || !String(extracted[f.key]).trim()
  ).map((f) => ({ key: f.key, label: f.label }));

  return NextResponse.json({
    mode,
    fileName,
    sourceText: rawText.slice(0, 8000),
    extracted,
    filledFields,
    missingRequiredFields,
  });
}
