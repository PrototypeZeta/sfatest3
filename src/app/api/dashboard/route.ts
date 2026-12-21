import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { BUSINESS_CATEGORIES, OPPORTUNITY_STAGES, SALES_TYPES } from '@/lib/constants';
import { convertToJpy, ensureCurrencyRates } from '@/lib/currency';
import { ensureFiscalConfig } from '@/lib/fiscalServer';
import {
  buildBuckets,
  indexToYm,
  isYmInRange,
  resolvePeriod,
  toJstYearMonth,
  ymToIndex,
} from '@/lib/fiscal';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const modeParam = searchParams.get('mode');
  const yearParam = searchParams.get('year');
  const subParam = searchParams.get('sub');

  const parsedYear = yearParam !== null && yearParam !== '' ? Number(yearParam) : null;
  const parsedSub = subParam !== null && subParam !== '' ? Number(subParam) : null;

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

  const resolvedPeriod = resolvePeriod(
    {
      mode: modeParam,
      year: parsedYear,
      sub: parsedSub,
    },
    fiscalConfig.startMonth
  );

  const rateMap: Record<string, number> = { JPY: 1 };
  for (const r of currencyRates) {
    rateMap[r.code] = r.rateToJpy;
  }
  const jpyOf = (o: { amount: number; currency?: string | null }) =>
    convertToJpy(o.amount, o.currency, rateMap);

  const isAll = resolvedPeriod.mode === 'all';

  // Filter opportunities by closeDate when a specific period is selected
  const filteredOpps = isAll
    ? opportunities
    : opportunities.filter((o) => {
        if (!o.closeDate) return false;
        return isYmInRange(
          toJstYearMonth(new Date(o.closeDate)),
          resolvedPeriod.startYm,
          resolvedPeriod.endYm
        );
      });

  // Track open opportunities with no closeDate so users don't miss them in period views
  const unscheduledOpenOpps = opportunities.filter(
    (o) => !o.closeDate && o.stage !== 'CLOSED_WON' && o.stage !== 'CLOSED_LOST'
  );
  const unscheduledOpenCount = unscheduledOpenOpps.length;
  const unscheduledOpenAmount = unscheduledOpenOpps.reduce((sum, o) => sum + jpyOf(o), 0);

  // Filter activities for rep summary when a specific period is selected
  const filteredActivities = isAll
    ? allActivities
    : allActivities.filter((a) =>
        isYmInRange(
          toJstYearMonth(new Date(a.activityDate)),
          resolvedPeriod.startYm,
          resolvedPeriod.endYm
        )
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

  // Build monthly trend buckets
  let trendBuckets = resolvedPeriod.buckets;
  if (isAll) {
    const datedIndices = opportunities
      .filter((o) => o.closeDate)
      .map((o) => ymToIndex(toJstYearMonth(new Date(o.closeDate!))));
    if (datedIndices.length > 0) {
      const minIdx = Math.min(...datedIndices);
      const maxIdx = Math.max(...datedIndices);
      const clampedStart = Math.max(minIdx, maxIdx - 11);
      trendBuckets = buildBuckets(indexToYm(clampedStart), indexToYm(maxIdx));
    }
  }

  const bucketMap = new Map<
    string,
    {
      key: string;
      label: string;
      fullLabel: string;
      wonAmount: number;
      weightedOpenAmount: number;
      openAmount: number;
      wonCount: number;
      openCount: number;
    }
  >();

  for (const b of trendBuckets) {
    bucketMap.set(b.key, {
      key: b.key,
      label: b.label,
      fullLabel: b.fullLabel,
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
    const key = `${ym.year}-${String(ym.month).padStart(2, '0')}`;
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

  const monthlyTrend = trendBuckets.map((b) => bucketMap.get(b.key)!);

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
    period: {
      mode: resolvedPeriod.mode,
      year: resolvedPeriod.year,
      sub: resolvedPeriod.sub,
      label: resolvedPeriod.label,
      shortLabel: resolvedPeriod.shortLabel,
      rangeText: resolvedPeriod.rangeText,
      isCurrent: resolvedPeriod.isCurrent,
      startMonth: resolvedPeriod.startMonth,
      endMonth: resolvedPeriod.endMonth,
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
    monthlyTrend,
    stageSummary,
    categorySummary,
    salesTypeSummary,
    repSummary,
    recentActivities: allActivities.slice(0, 8),
    topOpportunities,
  });
}
