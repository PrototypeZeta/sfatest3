import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';
import {
  formatCurrency,
  getBusinessCategoryMeta,
  getDealTypeMeta,
  getSalesTypeMeta,
  getStageMeta,
} from '@/lib/constants';
import { extractGeminiText, getFastThinkingConfig, getGeminiModel } from '@/lib/gemini';
import { convertToJpy, getCurrencyRateMap } from '@/lib/currency';

interface InsightCard {
  title: string;
  category: 'EXPANSION' | 'REVENUE' | 'RISK';
  impactLabel: string;
  detail: string;
  action: string;
  opportunityId?: string;
  accountId?: string;
}

interface PriorityAction {
  rank: number;
  title: string;
  ownerName: string;
  targetName: string;
  opportunityId?: string;
  accountId?: string;
  expectedImpact: string;
  reason: string;
}

interface SalesInsightsPayload {
  mode: 'gemini' | 'analytics';
  generatedAt: string;
  executiveSummary: string;
  metrics: {
    openPipeline: number;
    weightedForecast: number;
    massProdPipeline: number;
    underVisitedTargets: number;
    priceGapQuotesCount: number;
  };
  expansionOpportunities: InsightCard[];
  revenueLevers: InsightCard[];
  priorityActions: PriorityAction[];
  answer?: string;
}

async function gatherSalesSnapshot() {
  const [accounts, opportunities, activities, quotes, rateMap] = await Promise.all([
    prisma.account.findMany({
      include: {
        parentAccount: true,
        childAccounts: true,
        owner: true,
        opportunities: true,
      },
    }),
    prisma.opportunity.findMany({
      include: {
        account: { include: { parentAccount: true, childAccounts: true } },
        owner: true,
        activities: { orderBy: { activityDate: 'desc' }, take: 5 },
        quotes: { include: { items: true } },
      },
      orderBy: { amount: 'desc' },
    }),
    prisma.activity.findMany({
      include: { account: true, opportunity: true, owner: true },
      orderBy: { activityDate: 'desc' },
    }),
    prisma.quote.findMany({
      include: { account: true, opportunity: true, items: true },
    }),
    getCurrencyRateMap(),
  ]);

  const jpyOf = (o: { amount: number; currency?: string | null }) =>
    convertToJpy(o.amount, o.currency, rateMap);

  const now = new Date();
  const isThisMonth = (d: Date) =>
    d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();

  const openOpps = opportunities.filter(
    (o) => o.stage !== 'CLOSED_WON' && o.stage !== 'CLOSED_LOST'
  );
  const wonOpps = opportunities.filter((o) => o.stage === 'CLOSED_WON');

  const openPipeline = openOpps.reduce((s, o) => s + jpyOf(o), 0);
  const weightedForecast = openOpps.reduce(
    (s, o) => s + Math.round((jpyOf(o) * o.probability) / 100),
    0
  );
  const massProdPipeline = openOpps
    .filter((o) => o.dealType === 'MASS_PRODUCTION')
    .reduce((s, o) => s + jpyOf(o), 0);

  // Under-visited opportunities/accounts vs monthlyVisitTarget
  const underVisitedOpps = openOpps
    .filter((o) => o.monthlyVisitTarget && o.monthlyVisitTarget > 0)
    .map((o) => {
      const visitsThisMonth = activities.filter(
        (a) =>
          a.opportunityId === o.id &&
          (a.type === 'VISIT' || a.type === 'ONLINE') &&
          isThisMonth(new Date(a.activityDate))
      ).length;
      return {
        opp: o,
        visitsThisMonth,
        target: o.monthlyVisitTarget!,
        gap: o.monthlyVisitTarget! - visitsThisMonth,
      };
    })
    .filter((x) => x.gap > 0)
    .sort((a, b) => jpyOf(b.opp) - jpyOf(a.opp));

  // Quotes with targetPrice gap
  const priceGapQuotes = quotes
    .map((q) => {
      const gapItems = q.items.filter(
        (it) => it.targetPrice !== null && it.targetPrice !== undefined && it.unitPrice > it.targetPrice
      );
      return { quote: q, gapItems };
    })
    .filter((x) => x.gapItems.length > 0);

  // Parent-child group cross-sell opportunities
  const groupPairs = accounts.filter((a) => a.parentAccountId && a.parentAccount);

  return {
    accounts,
    opportunities,
    openOpps,
    wonOpps,
    activities,
    quotes,
    openPipeline,
    weightedForecast,
    massProdPipeline,
    underVisitedOpps,
    priceGapQuotes,
    groupPairs,
  };
}

function buildHeuristicInsights(
  snap: Awaited<ReturnType<typeof gatherSalesSnapshot>>,
  question?: string
): SalesInsightsPayload {
  const expansionOpportunities: InsightCard[] = [];
  const revenueLevers: InsightCard[] = [];
  const priorityActions: PriorityAction[] = [];

  // 1. Group cross-sell insight
  for (const child of snap.groupPairs.slice(0, 2)) {
    const parent = child.parentAccount!;
    expansionOpportunities.push({
      title: `グループ企業間クロスセル：${parent.name} × ${child.name}`,
      category: 'EXPANSION',
      impactLabel: '横展開ポテンシャル高',
      detail: `親会社「${parent.name}」と子会社「${child.name}」の双方で接点があります。子会社での技術評価実績・信頼性データを親会社の調達・経営企画部門へ共有することで、グループ標準採用へ引き上げる絶好の糸口です。`,
      action: `${parent.name} のキーマン向けに、${child.name} での評価合格実績を組み込んだグループ一括導入提案書を作成する。`,
      accountId: parent.id,
    });
  }

  // 2. Mass production expansion insight
  const massOpps = snap.openOpps.filter((o) => o.dealType === 'MASS_PRODUCTION');
  for (const mo of massOpps.slice(0, 2)) {
    expansionOpportunities.push({
      title: `量産化案件の長期LTV最大化：${mo.name}`,
      category: 'EXPANSION',
      impactLabel: mo.annualVolume
        ? `年間 ${mo.annualVolume.toLocaleString()} 台規模`
        : formatCurrency(mo.amount),
      detail: `${mo.account.name} 向けの量産化案件（量産開始予定: ${
        mo.massProdStartMonth || '未確定'
      } / 現在ステージ: ${getStageMeta(mo.stage).label}）。量産採用を獲得できれば複数年にわたる安定収益源になります。`,
      action: `競合（${
        mo.competitor || '他社'
      }）に対する品質・供給BCP優位性を明確化し、評価サンプル〜品質保証書締結までのマイルストーンを逆算合意する。`,
      opportunityId: mo.id,
      accountId: mo.accountId,
    });
  }

  // 3. Cross-category expansion (Product Sales -> Service / Maintenance)
  const serviceAccounts = new Set(
    snap.opportunities
      .filter((o) => o.businessCategory === 'SERVICE' || o.businessCategory === 'MAINTENANCE')
      .map((o) => o.accountId)
  );
  const productOnlyOpps = snap.openOpps.filter(
    (o) => o.businessCategory === 'PRODUCT_SALES' && !serviceAccounts.has(o.accountId)
  );
  if (productOnlyOpps.length > 0) {
    const po = productOnlyOpps[0];
    expansionOpportunities.push({
      title: `製販→サービス/保守へのクロスセル：${po.account.name}`,
      category: 'EXPANSION',
      impactLabel: `本体 ${formatCurrency(po.amount)}＋保守上乗せ`,
      detail: `${po.account.name} では製品販売（製販）案件「${po.name}」が進行中ですが、導入支援・年間保守サポート案件が未提案です。製品導入と同時提案することでストック収益と顧客囲い込みを同時に実現できます。`,
      action: `本体見積りの提案に合わせ、初年度導入支援・予防保守パッケージのオプション見積りを併記する。`,
      opportunityId: po.id,
      accountId: po.accountId,
    });
  }

  // 4. Won customer upsell
  if (snap.wonOpps.length > 0) {
    const w = snap.wonOpps[0];
    expansionOpportunities.push({
      title: `既存受注顧客へのアップセル：${w.account.name}`,
      category: 'EXPANSION',
      impactLabel: `既存受注 ${formatCurrency(w.amount)}`,
      detail: `「${w.name}」（${getBusinessCategoryMeta(w.businessCategory).label} / ${getDealTypeMeta(w.dealType).label}）で受注実績があり信頼関係が構築済みです。保守・周辺モジュール・別部門展開の追加提案が最も低い獲得コストで収益を伸ばせます。`,
      action: `オンボーディング定着確認のタイミングで、上位プランや関連製品の追加提案MTGを設定する。`,
      opportunityId: w.id,
      accountId: w.accountId,
    });
  }

  // Revenue Levers 1: Under-visited targets
  for (const uv of snap.underVisitedOpps.slice(0, 2)) {
    revenueLevers.push({
      title: `目標訪問回数の未達フォロー：${uv.opp.name}`,
      category: 'RISK',
      impactLabel: `今月 ${uv.visitsThisMonth}/${uv.target}回（${formatCurrency(uv.opp.amount)}）`,
      detail: `${uv.opp.account.name}（担当: ${
        uv.opp.owner?.name || '未設定'
      }）は月間目標 ${uv.target} 回に対し、今月の訪問/Web面談が ${
        uv.visitsThisMonth
      } 回に留まっています。大型案件の接点不足は競合差し込みリスクに直結します。`,
      action: `今週中にマネージャー同行または技術フォロー面談を1回追加し、ネクストステップ「${
        uv.opp.nextStep || '決裁プロセス確認'
      }」を前進させる。`,
      opportunityId: uv.opp.id,
      accountId: uv.opp.accountId,
    });
  }

  // Revenue Levers 2: Quote price gap
  for (const pg of snap.priceGapQuotes.slice(0, 2)) {
    const first = pg.gapItems[0];
    const diffPct = first.targetPrice
      ? Math.round(((first.unitPrice - first.targetPrice) / first.targetPrice) * 100)
      : 0;
    revenueLevers.push({
      title: `単価ギャップ攻略（値引き回避）：${pg.quote.title}`,
      category: 'REVENUE',
      impactLabel: `目標単価比 +${diffPct}%（総額 ${formatCurrency(pg.quote.totalAmount)}）`,
      detail: `${pg.quote.account.name} 向け見積（${pg.quote.quoteNumber}）の「${
        first.productName
      }」は提示単価 ${formatCurrency(first.unitPrice)} に対し顧客目標単価 ${formatCurrency(
        first.targetPrice || 0
      )} と約${diffPct}%の乖離があります。単純値下げは粗利を圧迫します。`,
      action: `年間コミット数量や複数年契約を条件とした段階ボリュームディスカウント、または保守・納期保証の付加価値で粗利率を守る交渉に切り替える。`,
      opportunityId: pg.quote.opportunityId || undefined,
      accountId: pg.quote.accountId,
    });
  }

  // Priority Actions Top 3 (sorted by weighted revenue leverage)
  const rankedOpps = [...snap.openOpps]
    .sort((a, b) => b.amount * (100 - b.probability + 20) - a.amount * (100 - a.probability + 20))
    .slice(0, 3);

  rankedOpps.forEach((opp, idx) => {
    const st = getStageMeta(opp.stage);
    priorityActions.push({
      rank: idx + 1,
      title:
        opp.stage === 'NEGOTIATION'
          ? `最終条件合意で今期クローズを確定させる`
          : opp.stage === 'PROPOSAL'
          ? `決裁者同席デモで「見積・交渉」へ引き上げる`
          : `技術評価とサンプル投入で競合を先行ロックする`,
      ownerName: opp.owner?.name || '未設定',
      targetName: `${opp.account.name} / ${opp.name}`,
      opportunityId: opp.id,
      accountId: opp.accountId,
      expectedImpact: formatCurrency(opp.amount),
      reason: `現在「${st.label} (${opp.probability}%)」。ネクストステップ「${
        opp.nextStep || '次回提案日程の確定'
      }」を前倒しすることで最も効率よく今期売上を押し上げられます。`,
    });
  });

  const executiveSummary = `現在、進行中パイプライン総額は ${formatCurrency(
    snap.openPipeline
  )}（確度加重予測 ${formatCurrency(
    snap.weightedForecast
  )}）。そのうち量産化案件が ${formatCurrency(
    snap.massProdPipeline
  )} を占めています。目標訪問回数が未達の重点案件が ${
    snap.underVisitedOpps.length
  } 件、目標単価とのギャップ調整が必要な見積りが ${
    snap.priceGapQuotes.length
  } 件あり、これらへの集中フォローとグループ企業間の横展開が最短の収益向上ルートです。`;

  let answer: string | undefined;
  if (question && question.trim()) {
    const q = question.trim();
    if (/訪問|フォロー|未達|活動/.test(q)) {
      const list = snap.underVisitedOpps
        .slice(0, 3)
        .map(
          (u) =>
            `・${u.opp.account.name}「${u.opp.name}」（担当: ${
              u.opp.owner?.name || '未設定'
            } / 今月 ${u.visitsThisMonth}回 vs 目標 ${u.target}回 / ${formatCurrency(u.opp.amount)}）`
        )
        .join('\n');
      answer = `今月の訪問目標に対して実績が不足している重点案件は以下の通りです：\n${
        list || '・現在、目標訪問回数が未達の進行中商談はありません。'
      }\n\nまずは金額規模が大きい上位2件へマネージャー同行またはWeb進捗確認をセットすることをおすすめします。`;
    } else if (/量産|単発|拡販|クロスセル|アップセル/.test(q)) {
      const list = massOpps
        .map(
          (m) =>
            `・${m.account.name}「${m.name}」（${formatCurrency(m.amount)} / 量産開始: ${
              m.massProdStartMonth || '未定'
            } / 年間予定: ${m.annualVolume ? m.annualVolume.toLocaleString() + '台' : '未定'}）`
        )
        .join('\n');
      answer = `拡販の最大の柱は「量産化案件の確実な採用」と「親グループへの横展開」です。\n\n【進行中の量産化案件】\n${
        list || '・量産化案件の登録はまだありません。'
      }\n\n単発案件で評価を得た顧客に対し、量産モデルへのスペックインおよびグループ会社紹介をセットで提案することでLTVを最大化できます。`;
    } else {
      const top2 = snap.openOpps
        .slice(0, 2)
        .map(
          (o) =>
            `・${o.account.name}「${o.name}」（${formatCurrency(o.amount)} / ${
              getStageMeta(o.stage).label
            } ${o.probability}% / 担当: ${o.owner?.name || '未設定'}）`
        )
        .join('\n');
      answer = `ご質問「${q}」に対する最新データからの戦略アドバイスです。\n\n現在の進行中パイプライン総額は ${formatCurrency(
        snap.openPipeline
      )}（加重予測 ${formatCurrency(
        snap.weightedForecast
      )}）です。短期で収益を最大化する最優先ターゲットは以下の2案件です：\n${top2}\n\nこれらの案件で「見積条件の早期合意（ボリューム割引の条件化）」と「月間目標訪問の確実な消化」を行うことが、最も確度の高い売上上積み策になります。`;
    }
  }

  return {
    mode: 'analytics',
    generatedAt: new Date().toISOString(),
    executiveSummary,
    metrics: {
      openPipeline: snap.openPipeline,
      weightedForecast: snap.weightedForecast,
      massProdPipeline: snap.massProdPipeline,
      underVisitedTargets: snap.underVisitedOpps.length,
      priceGapQuotesCount: snap.priceGapQuotes.length,
    },
    expansionOpportunities,
    revenueLevers,
    priorityActions,
    answer,
  };
}

async function generateGeminiInsights(
  snap: Awaited<ReturnType<typeof gatherSalesSnapshot>>,
  fallback: SalesInsightsPayload,
  question?: string
): Promise<SalesInsightsPayload | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = getGeminiModel();
  const contextJson = JSON.stringify({
    metrics: fallback.metrics,
    opportunities: snap.openOpps.map((o) => ({
      id: o.id,
      name: o.name,
      accountId: o.accountId,
      accountName: o.account.name,
      parentAccountName: o.account.parentAccount?.name || null,
      businessCategory: getBusinessCategoryMeta(o.businessCategory).label,
      dealType: getDealTypeMeta(o.dealType).label,
      salesType: getSalesTypeMeta(o.salesType).label,
      stage: o.stage,
      probability: o.probability,
      amount: o.amount,
      monthlyVisitTarget: o.monthlyVisitTarget,
      massProdStartMonth: o.massProdStartMonth,
      annualVolume: o.annualVolume,
      competitor: o.competitor,
      nextStep: o.nextStep,
      ownerName: o.owner?.name || null,
      recentActivities: o.activities.slice(0, 2).map((a) => ({
        date: a.activityDate,
        type: a.type,
        subject: a.subject,
      })),
    })),
    underVisited: snap.underVisitedOpps.map((u) => ({
      opportunityId: u.opp.id,
      name: u.opp.name,
      visitsThisMonth: u.visitsThisMonth,
      target: u.target,
    })),
    priceGapQuotes: snap.priceGapQuotes.map((p) => ({
      quoteNumber: p.quote.quoteNumber,
      title: p.quote.title,
      accountName: p.quote.account.name,
      totalAmount: p.quote.totalAmount,
      gapItems: p.gapItems.map((i) => ({
        productName: i.productName,
        unitPrice: i.unitPrice,
        targetPrice: i.targetPrice,
      })),
    })),
  });

  const prompt = `あなたはBtoB製造業・エンタープライズ営業のトップ営業戦略コンサルタントAIです。
以下のSFA実データをもとに、営業マネージャー・経営陣向けの「拡販への糸口」と「収益向上のための攻略ポイント」を具体的なJSON形式で出力してください。
実データに存在する取引先名・商談名・金額・担当者名・ID・事業区分（製販/サービス/保守等）を必ず根拠として引用してください。

【SFA実データ】
${contextJson}

${question ? `【マネージャーからの具体的な質問】\n${question}\n` : ''}

【出力JSONスキーマ】
{
  "executiveSummary": "2〜3文の鋭い総括",
  "expansionOpportunities": [
    { "title": "...", "category": "EXPANSION", "impactLabel": "...", "detail": "...", "action": "...", "opportunityId": "該当IDまたは省略", "accountId": "該当IDまたは省略" }
  ],
  "revenueLevers": [
    { "title": "...", "category": "REVENUE" または "RISK", "impactLabel": "...", "detail": "...", "action": "...", "opportunityId": "該当IDまたは省略", "accountId": "該当IDまたは省略" }
  ],
  "priorityActions": [
    { "rank": 1, "title": "...", "ownerName": "...", "targetName": "...", "opportunityId": "該当IDまたは省略", "expectedImpact": "...", "reason": "..." }
  ],
  "answer": "${question ? '質問に対する具体的かつデータに基づいた回答（日本語・箇条書き活用）' : ''}"
}`;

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
            temperature: 0.25,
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
      mode: 'gemini',
      generatedAt: new Date().toISOString(),
      executiveSummary: parsed.executiveSummary || fallback.executiveSummary,
      metrics: fallback.metrics,
      expansionOpportunities:
        Array.isArray(parsed.expansionOpportunities) && parsed.expansionOpportunities.length > 0
          ? parsed.expansionOpportunities
          : fallback.expansionOpportunities,
      revenueLevers:
        Array.isArray(parsed.revenueLevers) && parsed.revenueLevers.length > 0
          ? parsed.revenueLevers
          : fallback.revenueLevers,
      priorityActions:
        Array.isArray(parsed.priorityActions) && parsed.priorityActions.length > 0
          ? parsed.priorityActions
          : fallback.priorityActions,
      answer: parsed.answer || fallback.answer,
    };
  } catch {
    return null;
  }
}

async function generateFastGeminiAnswer(
  snap: Awaited<ReturnType<typeof gatherSalesSnapshot>>,
  fallback: SalesInsightsPayload,
  question: string
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = getGeminiModel();
  const compactData = JSON.stringify({
    metrics: fallback.metrics,
    opportunities: snap.openOpps.slice(0, 12).map((o) => ({
      name: o.name,
      account: o.account.name,
      businessCategory: getBusinessCategoryMeta(o.businessCategory).label,
      dealType: getDealTypeMeta(o.dealType).label,
      salesType: getSalesTypeMeta(o.salesType).label,
      stage: o.stage,
      probability: o.probability,
      amount: o.amount,
      monthlyVisitTarget: o.monthlyVisitTarget,
      competitor: o.competitor,
      nextStep: o.nextStep,
      owner: o.owner?.name || null,
    })),
    underVisited: snap.underVisitedOpps.slice(0, 5).map((u) => ({
      name: u.opp.name,
      account: u.opp.account.name,
      visits: `${u.visitsThisMonth}/${u.target}`,
      amount: u.opp.amount,
    })),
  });

  const prompt = `あなたはBtoB営業戦略コンサルタントAIです。以下のSFA実データをもとに、マネージャーの質問へ簡潔かつ具体的に（箇条書きを活用し300〜500文字程度で）回答してください。

【SFA実データ】
${compactData}

【質問】
${question}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.25,
            thinkingConfig: getFastThinkingConfig(model),
          },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return extractGeminiText(data);
  } catch {
    return null;
  }
}

const CACHE_KEY = 'sales-insights';

export async function GET() {
  const session = await getSessionUser();
  if (!session || !canDeleteRecords(session.role)) {
    return NextResponse.json(
      { error: 'この分析機能は管理者・マネージャー権限が必要です' },
      { status: 403 }
    );
  }

  // Fast path: return cached snapshot immediately
  const cached = await prisma.aiInsightCache.findUnique({ where: { key: CACHE_KEY } });
  if (cached) {
    try {
      const parsed = JSON.parse(cached.payload) as SalesInsightsPayload;
      return NextResponse.json({ ...parsed, cached: true });
    } catch {
      // ignore corrupted cache and regenerate
    }
  }

  // First-ever load: return fast local analytics snapshot immediately without blocking on LLM
  const snap = await gatherSalesSnapshot();
  const initial = buildHeuristicInsights(snap);
  await prisma.aiInsightCache.upsert({
    where: { key: CACHE_KEY },
    create: { key: CACHE_KEY, payload: JSON.stringify(initial) },
    update: { payload: JSON.stringify(initial) },
  });

  return NextResponse.json({ ...initial, cached: false });
}

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session || !canDeleteRecords(session.role)) {
    return NextResponse.json(
      { error: 'この分析機能は管理者・マネージャー権限が必要です' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const question = typeof body.question === 'string' && body.question.trim() ? body.question.trim() : undefined;

  const snap = await gatherSalesSnapshot();
  const fallback = buildHeuristicInsights(snap, question);

  // Question-only fast path: answer the question without regenerating the entire report
  if (question) {
    const geminiAnswer = await generateFastGeminiAnswer(snap, fallback, question);
    return NextResponse.json({
      mode: geminiAnswer ? 'gemini' : 'analytics',
      answer: geminiAnswer ?? fallback.answer,
    });
  }

  // Explicit full refresh: run Gemini (if configured) and persist to DB cache
  const geminiResult = await generateGeminiInsights(snap, fallback);
  const finalPayload = geminiResult ?? fallback;

  await prisma.aiInsightCache.upsert({
    where: { key: CACHE_KEY },
    create: { key: CACHE_KEY, payload: JSON.stringify(finalPayload) },
    update: { payload: JSON.stringify(finalPayload) },
  });

  return NextResponse.json({ ...finalPayload, cached: false });
}
