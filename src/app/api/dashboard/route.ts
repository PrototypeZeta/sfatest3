import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { BUSINESS_CATEGORIES, OPPORTUNITY_STAGES, SALES_TYPES } from '@/lib/constants';
import { convertToJpy, ensureCurrencyRates } from '@/lib/currency';
import { ensureFiscalConfig } from '@/lib/fiscalServer';
import {
  buildComparisonBuckets,
  formatFiscalTermLabel,
  formatYmParam,
  formatYmRange,
  getBucketKeyForYm,
  getFiscalEndYear,
  getFiscalTermBounds,
  getGroupByLabel,
  getPresetRange,
  indexToYm,
  isYmInRange,
  normalizeGroupBy,
  parseYmParam,
  toJstYearMonth,
  YearMonth,
  ymToIndex,
} from '@/lib/fiscal';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const allParam = searchParams.get('all') === '1';
  const fromParam = parseYmParam(searchParams.get('from'));
  const toParam = parseYmParam(searchParams.get('to'));
  const groupBy = normalizeGroupBy(searchParams.get('groupBy'));

  const [opportunities, leads, accountsCount, allActivities, users, currencyRates, fiscalConfig] =
    await Promise.all([
      prisma.opportunity.findMany({
        include: { account: true, owner: true },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.lead.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.account.count(),
      prisma.activity.findMany({
        include: { account: true, opportunity: true, owner: true },
        orderBy: { activityDate: 'desc' },
      }),
      prisma.user.findMany({
        orderBy: { code: 'asc' },
      }),
      ensureCurrencyRates(),
      ensureFiscalConfig(),
    ]);

  const now = new Date();
  const sm = fiscalConfig.startMonth;
  const currentEndYear = getFiscalEndYear(now, sm);
  const currentTermBounds = getFiscalTermBounds(currentEndYear, sm);
  const currentTermLabel = formatFiscalTermLabel(currentEndYear, sm);

  let isAll = allParam;
  let startYm: YearMonth | null = null;
  let endYm: YearMonth | null = null;

  if (!isAll) {
    if (fromParam && toParam) {
      if (ymToIndex(fromParam) <= ymToIndex(toParam)) {
        startYm = fromParam;
        endYm = toParam;
      } else {
        startYm = toParam;
        endYm = fromParam;
      }
    } else if (fromParam) {
      startYm = fromParam;
      endYm = fromParam;
    } else if (toParam) {
      startYm = toParam;
      endYm = toParam;
    } else {
      // デフォルトは今期
      startYm = currentTermBounds.startYm;
      endYm = currentTermBounds.endYm;
    }
  }

  // 表示ラベルの決定
  let rangeLabel = '全期間';
  let rangeText = '過去〜未来すべての商談を対象';
  if (!isAll && startYm && endYm) {
    rangeText = formatYmRange(startYm, endYm);
    // プリセットと一致する場合はわかりやすい期名などを出す
    const presets: Array<'current_term' | 'prev_term' | 'recent_3_terms' | 'recent_3_years' | 'current_year'> = [
      'current_term',
      'prev_term',
      'recent_3_terms',
      'recent_3_years',
      'current_year',
    ];
    let matchedLabel: string | null = null;
    for (const p of presets) {
      const pr = getPresetRange(p, sm, now);
      if (
        pr.startYm &&
        pr.endYm &&
        ymToIndex(pr.startYm) === ymToIndex(startYm) &&
        ymToIndex(pr.endYm) === ymToIndex(endYm)
      ) {
        matchedLabel = pr.label;
        break;
      }
    }
    if (matchedLabel) {
      rangeLabel = matchedLabel;
    } else if (ymToIndex(startYm) === ymToIndex(endYm)) {
      rangeLabel = `${startYm.year}年${startYm.month}月`;
    } else {
      rangeLabel = `${startYm.year}/${String(startYm.month).padStart(2, '0')}〜${endYm.year}/${String(endYm.month).padStart(2, '0')}`;
    }
  }

  const rateMap: Record<string, number> = { JPY: 1 };
  for (const r of currencyRates) {
    rateMap[r.code] = r.rateToJpy;
  }
  const jpyOf = (o: { amount: number; currency?: string | null }) =>
    convertToJpy(o.amount, o.currency, rateMap);

  // Filter opportunities by closeDate when a specific range is selected
  const filteredOpps = isAll
    ? opportunities
    : opportunities.filter((o) => {
        if (!o.closeDate) return false;
        return isYmInRange(toJstYearMonth(new Date(o.closeDate)), startYm, endYm);
      });

  // Track open opportunities with no closeDate so users don't miss them in range views
  const unscheduledOpenOpps = opportunities.filter(
    (o) => !o.closeDate && o.stage !== 'CLOSED_WON' && o.stage !== 'CLOSED_LOST'
  );
  const unscheduledOpenCount = unscheduledOpenOpps.length;
  const unscheduledOpenAmount = unscheduledOpenOpps.reduce((sum, o) => sum + jpyOf(o), 0);

  // Filter activities for rep summary when a specific range is selected
  const filteredActivities = isAll
    ? allActivities
    : allActivities.filter((a) =>
        isYmInRange(toJstYearMonth(new Date(a.activityDate)), startYm, endYm)
      );

  const openOpps = filteredOpps.filter(
    (o) => o.stage !== 'CLOSED_WON' && o.stage !== 'CLOSED_LOST'
  );
  const wonOpps = filteredOpps.filter((o) => o.stage === 'CLOSED_WON');

  const openPipelineAmount = openOpps.reduce((sum, o) => sum + jpyOf(o), 0);
  const weightedPipelineAmount = openOpps.reduce(
    (sum, o) => sum + Math.round((jpyOf(o) * o.probability) / 100),
    0
  );
  const wonAmount = wonOpps.reduce((sum, o) => sum + jpyOf(o), 0);

  // Determine bucket bounds for comparison series
  let bucketStartYm: YearMonth;
  let bucketEndYm: YearMonth;
  if (!isAll && startYm && endYm) {
    bucketStartYm = startYm;
    bucketEndYm = endYm;
  } else {
    const datedIndices = opportunities
      .filter((o) => o.closeDate)
      .map((o) => ymToIndex(toJstYearMonth(new Date(o.closeDate!))));
    if (datedIndices.length > 0) {
      bucketStartYm = indexToYm(Math.min(...datedIndices));
      bucketEndYm = indexToYm(Math.max(...datedIndices));
    } else {
      bucketStartYm = currentTermBounds.startYm;
      bucketEndYm = currentTermBounds.endYm;
    }
  }

  const buckets = buildComparisonBuckets(groupBy, bucketStartYm, bucketEndYm, sm);
  const bucketMap = new Map<
    string,
    {
      key: string;
      label: string;
      fullLabel: string;
      rangeText: string;
      wonAmount: number;
      weightedOpenAmount: number;
      openAmount: number;
      wonCount: number;
      openCount: number;
    }
  >();

  for (const b of buckets) {
    bucketMap.set(b.key, {
      key: b.key,
      label: b.label,
      fullLabel: b.fullLabel,
      rangeText: b.rangeText,
      wonAmount: 0,
      weightedOpenAmount: 0,
      openAmount: 0,
      wonCount: 0,
      openCount: 0,
    });
  }

  for (const o of filteredOpps) {
    if (!o.closeDate) continue;
    const ym = toJstYearMonth(new Date(o.closeDate));
    const key = getBucketKeyForYm(ym, groupBy, sm);
    const bucket = bucketMap.get(key);
    if (!bucket) continue;
    const amt = jpyOf(o);
    if (o.stage === 'CLOSED_WON') {
      bucket.wonAmount += amt;
      bucket.wonCount += 1;
    } else if (o.stage !== 'CLOSED_LOST') {
      bucket.openAmount += amt;
      bucket.weightedOpenAmount += Math.round((amt * o.probability) / 100);
      bucket.openCount += 1;
    }
  }

  const rawSeries = buckets.map((b) => bucketMap.get(b.key)!);
  const comparisonSeries = rawSeries.map((item, idx) => {
    const projectedTotal = item.wonAmount + item.weightedOpenAmount;
    const prev = idx > 0 ? rawSeries[idx - 1] : null;
    const prevProjected = prev ? prev.wonAmount + prev.weightedOpenAmount : 0;
    const diffPct =
      prev && prevProjected > 0
        ? Math.round(((projectedTotal - prevProjected) / prevProjected) * 100)
        : null;
    const wonDiffPct =
      prev && prev.wonAmount > 0
        ? Math.round(((item.wonAmount - prev.wonAmount) / prev.wonAmount) * 100)
        : null;
    return {
      ...item,
      projectedTotal,
      diffPct,
      wonDiffPct,
    };
  });

  const stageSummary = OPPORTUNITY_STAGES.map((st) => {
    const items = filteredOpps.filter((o) => o.stage === st.key);
    return {
      key: st.key,
      label: st.label,
      color: st.color,
      count: items.length,
      amount: items.reduce((sum, o) => sum + jpyOf(o), 0),
    };
  });

  const categorySummary = BUSINESS_CATEGORIES.map((cat) => {
    const openItems = openOpps.filter((o) => o.businessCategory === cat.key);
    const wonItems = wonOpps.filter((o) => o.businessCategory === cat.key);
    return {
      key: cat.key,
      label: cat.label,
      shortLabel: cat.shortLabel,
      color: cat.color,
      count: openItems.length,
      openAmount: openItems.reduce((sum, o) => sum + jpyOf(o), 0),
      wonAmount: wonItems.reduce((sum, o) => sum + jpyOf(o), 0),
    };
  });

  const salesTypeSummary = SALES_TYPES.map((st) => {
    const openItems = openOpps.filter((o) => o.salesType === st.key);
    const wonItems = wonOpps.filter((o) => o.salesType === st.key);
    return {
      key: st.key,
      label: st.label,
      color: st.color,
      count: openItems.length,
      openAmount: openItems.reduce((sum, o) => sum + jpyOf(o), 0),
      wonAmount: wonItems.reduce((sum, o) => sum + jpyOf(o), 0),
    };
  });

  const repSummary = users.map((u) => {
    const repOpps = filteredOpps.filter((o) => o.ownerId === u.id);
    const repActs = filteredActivities.filter((a) => a.ownerId === u.id);
    const repOpenAmount = repOpps
      .filter((o) => o.stage !== 'CLOSED_WON' && o.stage !== 'CLOSED_LOST')
      .reduce((s, o) => s + jpyOf(o), 0);
    const repWonAmount = repOpps
      .filter((o) => o.stage === 'CLOSED_WON')
      .reduce((s, o) => s + jpyOf(o), 0);
    return {
      id: u.id,
      name: u.name,
      department: u.department,
      activityCount: repActs.length,
      opportunityCount: repOpps.length,
      openAmount: repOpenAmount,
      wonAmount: repWonAmount,
    };
  });

  const topOpportunities = [...openOpps]
    .sort((a, b) => jpyOf(b) - jpyOf(a))
    .slice(0, 5)
    .map((o) => ({
      ...o,
      amountJpy: jpyOf(o),
    }));

  return NextResponse.json({
    baseCurrency: 'JPY',
    currencyRates,
    fiscalConfig,
    range: {
      isAll,
      from: startYm ? formatYmParam(startYm) : null,
      to: endYm ? formatYmParam(endYm) : null,
      label: rangeLabel,
      rangeText,
      groupBy,
      groupByLabel: getGroupByLabel(groupBy),
      startMonth: fiscalConfig.startMonth,
      endMonth: fiscalConfig.endMonth,
      currentTermLabel,
      currentTermFrom: formatYmParam(currentTermBounds.startYm),
      currentTermTo: formatYmParam(currentTermBounds.endYm),
    },
    kpi: {
      openPipelineAmount,
      weightedPipelineAmount,
      wonAmount,
      wonOpportunityCount: wonOpps.length,
      openOpportunityCount: openOpps.length,
      unscheduledOpenCount,
      unscheduledOpenAmount,
      activeLeadCount: leads.filter((l) => l.status !== 'CONVERTED' && l.status !== 'UNQUALIFIED')
        .length,
      accountsCount,
    },
    comparisonSeries,
    stageSummary,
    categorySummary,
    salesTypeSummary,
    repSummary,
    recentActivities: allActivities.slice(0, 8),
    topOpportunities,
  });
}
