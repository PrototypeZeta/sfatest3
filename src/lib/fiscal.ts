export type PeriodMode =
  | 'fiscal_year'
  | 'half'
  | 'quarter'
  | 'calendar_year'
  | 'month'
  | 'all';

export interface YearMonth {
  year: number;
  month: number; // 1..12
}

export interface PeriodBucket {
  key: string; // YYYY-MM
  year: number;
  month: number;
  label: string; // e.g. "1月" or "26/01"
  fullLabel: string; // e.g. "2026年1月"
}

export interface ResolvedPeriod {
  mode: PeriodMode;
  startMonth: number; // 1..12 (期首月)
  endMonth: number; // 1..12 (決算月)
  year: number; // fiscal_year/half/quarter -> 終了年(決算年), calendar_year/month -> 西暦年
  sub: number; // half: 1|2, quarter: 1..4, month: 1..12, otherwise 0
  label: string; // e.g. "2026年12月期", "2027年2月期 Q1", "2026年（暦年）", "2026年12月", "全期間"
  shortLabel: string; // e.g. "2026年12月期"
  rangeText: string; // e.g. "2026/01/01 〜 2026/12/31"
  isCurrent: boolean;
  startYm: YearMonth | null;
  endYm: YearMonth | null;
  buckets: PeriodBucket[];
}

export const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

export function normalizeStartMonth(value: number | undefined | null): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1 || n > 12) return 1;
  return n;
}

/** 期首月(1..12)から決算月(終了月 1..12)を算出 */
export function getEndMonth(startMonth: number): number {
  const sm = normalizeStartMonth(startMonth);
  return sm === 1 ? 12 : sm - 1;
}

/** 決算月(1..12)から期首月(1..12)を算出 */
export function getStartMonthFromEndMonth(endMonth: number): number {
  const em = normalizeStartMonth(endMonth);
  return em === 12 ? 1 : em + 1;
}

/** JST基準で Date から { year, month(1..12) } を取得 */
export function toJstYearMonth(date: Date): YearMonth {
  const jst = new Date(date.getTime() + JST_OFFSET_MS);
  return {
    year: jst.getUTCFullYear(),
    month: jst.getUTCMonth() + 1,
  };
}

export function ymToIndex(ym: YearMonth): number {
  return ym.year * 12 + (ym.month - 1);
}

export function indexToYm(index: number): YearMonth {
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return { year, month };
}

export function addMonths(ym: YearMonth, delta: number): YearMonth {
  return indexToYm(ymToIndex(ym) + delta);
}

export function isYmInRange(
  ym: YearMonth,
  startYm: YearMonth | null,
  endYm: YearMonth | null
): boolean {
  if (!startYm || !endYm) return true;
  const idx = ymToIndex(ym);
  return idx >= ymToIndex(startYm) && idx <= ymToIndex(endYm);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function formatYmRange(startYm: YearMonth, endYm: YearMonth): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const lastDay = daysInMonth(endYm.year, endYm.month);
  return `${startYm.year}/${pad(startYm.month)}/01 〜 ${endYm.year}/${pad(endYm.month)}/${pad(lastDay)}`;
}

/** 指定日時が属する期の「終了年（決算年）」を返す */
export function getFiscalEndYear(date: Date, startMonth: number): number {
  const sm = normalizeStartMonth(startMonth);
  const { year, month } = toJstYearMonth(date);
  if (sm === 1) return year;
  // 例: 3月始まり(2月決算): 2026/03 -> 2027年2月期, 2026/02 -> 2026年2月期
  return month >= sm ? year + 1 : year;
}

/** 期内の経過月インデックス (0..11) を返す */
export function getFiscalMonthOffset(month: number, startMonth: number): number {
  const sm = normalizeStartMonth(startMonth);
  return (month - sm + 12) % 12;
}

/** 終了年月で期を表記する（例: 2026年12月期, 2027年2月期） */
export function formatFiscalTermLabel(endYear: number, startMonth: number): string {
  const endMonth = getEndMonth(startMonth);
  return `${endYear}年${endMonth}月期`;
}

/** 期の開始年月・終了年月を返す */
export function getFiscalTermBounds(
  endYear: number,
  startMonth: number
): { startYm: YearMonth; endYm: YearMonth } {
  const sm = normalizeStartMonth(startMonth);
  const em = getEndMonth(sm);
  const startYear = sm === 1 ? endYear : endYear - 1;
  return {
    startYm: { year: startYear, month: sm },
    endYm: { year: endYear, month: em },
  };
}

export function buildBuckets(startYm: YearMonth, endYm: YearMonth): PeriodBucket[] {
  const startIdx = ymToIndex(startYm);
  const endIdx = ymToIndex(endYm);
  const spansMultipleYears = startYm.year !== endYm.year;
  const buckets: PeriodBucket[] = [];
  for (let idx = startIdx; idx <= endIdx; idx++) {
    const ym = indexToYm(idx);
    const padMonth = String(ym.month).padStart(2, '0');
    const shortYear = String(ym.year).slice(-2);
    buckets.push({
      key: `${ym.year}-${padMonth}`,
      year: ym.year,
      month: ym.month,
      label: spansMultipleYears ? `${shortYear}/${ym.month}月` : `${ym.month}月`,
      fullLabel: `${ym.year}年${ym.month}月`,
    });
  }
  return buckets;
}

/** 半期・四半期の月割りサマリー（設定画面のプレビュー用） */
export function getFiscalSchedulePreview(startMonth: number, now = new Date()) {
  const sm = normalizeStartMonth(startMonth);
  const em = getEndMonth(sm);
  const currentEndYear = getFiscalEndYear(now, sm);
  const { startYm, endYm } = getFiscalTermBounds(currentEndYear, sm);

  const halves = [1, 2].map((h) => {
    const hStart = addMonths(startYm, (h - 1) * 6);
    const hEnd = addMonths(hStart, 5);
    return {
      index: h,
      label: h === 1 ? '上期 (1H)' : '下期 (2H)',
      monthsLabel: `${hStart.month}月〜${hEnd.month}月`,
      rangeText: formatYmRange(hStart, hEnd),
    };
  });

  const quarters = [1, 2, 3, 4].map((q) => {
    const qStart = addMonths(startYm, (q - 1) * 3);
    const qEnd = addMonths(qStart, 2);
    return {
      index: q,
      label: `Q${q}`,
      monthsLabel: `${qStart.month}月〜${qEnd.month}月`,
      rangeText: formatYmRange(qStart, qEnd),
    };
  });

  return {
    startMonth: sm,
    endMonth: em,
    currentEndYear,
    currentTermLabel: formatFiscalTermLabel(currentEndYear, sm),
    currentRangeText: formatYmRange(startYm, endYm),
    halves,
    quarters,
  };
}

/** クエリパラメータと期首月から集計対象期間を解決 */
export function resolvePeriod(
  params: {
    mode?: string | null;
    year?: number | null;
    sub?: number | null;
  },
  startMonth: number,
  now = new Date()
): ResolvedPeriod {
  const sm = normalizeStartMonth(startMonth);
  const em = getEndMonth(sm);
  const nowYm = toJstYearMonth(now);
  const currentFiscalEndYear = getFiscalEndYear(now, sm);
  const currentOffset = getFiscalMonthOffset(nowYm.month, sm);
  const currentHalf = currentOffset < 6 ? 1 : 2;
  const currentQuarter = Math.floor(currentOffset / 3) + 1;

  const validModes: PeriodMode[] = [
    'fiscal_year',
    'half',
    'quarter',
    'calendar_year',
    'month',
    'all',
  ];
  const mode: PeriodMode = validModes.includes(params.mode as PeriodMode)
    ? (params.mode as PeriodMode)
    : 'fiscal_year';

  if (mode === 'all') {
    return {
      mode: 'all',
      startMonth: sm,
      endMonth: em,
      year: currentFiscalEndYear,
      sub: 0,
      label: '全期間（累計）',
      shortLabel: '全期間',
      rangeText: '過去〜未来すべての商談を対象',
      isCurrent: true,
      startYm: null,
      endYm: null,
      buckets: [],
    };
  }

  if (mode === 'fiscal_year') {
    const endYear =
      params.year && Number.isFinite(params.year) ? Math.floor(params.year) : currentFiscalEndYear;
    const { startYm, endYm } = getFiscalTermBounds(endYear, sm);
    const termLabel = formatFiscalTermLabel(endYear, sm);
    return {
      mode,
      startMonth: sm,
      endMonth: em,
      year: endYear,
      sub: 0,
      label: termLabel,
      shortLabel: termLabel,
      rangeText: formatYmRange(startYm, endYm),
      isCurrent: endYear === currentFiscalEndYear,
      startYm,
      endYm,
      buckets: buildBuckets(startYm, endYm),
    };
  }

  if (mode === 'half') {
    const endYear =
      params.year && Number.isFinite(params.year) ? Math.floor(params.year) : currentFiscalEndYear;
    const half = params.sub === 1 || params.sub === 2 ? params.sub : currentHalf;
    const { startYm: termStart } = getFiscalTermBounds(endYear, sm);
    const startYm = addMonths(termStart, (half - 1) * 6);
    const endYm = addMonths(startYm, 5);
    const termLabel = formatFiscalTermLabel(endYear, sm);
    const halfName = half === 1 ? '上期' : '下期';
    return {
      mode,
      startMonth: sm,
      endMonth: em,
      year: endYear,
      sub: half,
      label: `${termLabel} ${halfName}`,
      shortLabel: `${termLabel} ${halfName}`,
      rangeText: formatYmRange(startYm, endYm),
      isCurrent: endYear === currentFiscalEndYear && half === currentHalf,
      startYm,
      endYm,
      buckets: buildBuckets(startYm, endYm),
    };
  }

  if (mode === 'quarter') {
    const endYear =
      params.year && Number.isFinite(params.year) ? Math.floor(params.year) : currentFiscalEndYear;
    const quarter =
      params.sub && params.sub >= 1 && params.sub <= 4 ? Math.floor(params.sub) : currentQuarter;
    const { startYm: termStart } = getFiscalTermBounds(endYear, sm);
    const startYm = addMonths(termStart, (quarter - 1) * 3);
    const endYm = addMonths(startYm, 2);
    const termLabel = formatFiscalTermLabel(endYear, sm);
    return {
      mode,
      startMonth: sm,
      endMonth: em,
      year: endYear,
      sub: quarter,
      label: `${termLabel} Q${quarter}`,
      shortLabel: `${termLabel} Q${quarter}`,
      rangeText: formatYmRange(startYm, endYm),
      isCurrent: endYear === currentFiscalEndYear && quarter === currentQuarter,
      startYm,
      endYm,
      buckets: buildBuckets(startYm, endYm),
    };
  }

  if (mode === 'calendar_year') {
    const year =
      params.year && Number.isFinite(params.year) ? Math.floor(params.year) : nowYm.year;
    const startYm: YearMonth = { year, month: 1 };
    const endYm: YearMonth = { year, month: 12 };
    return {
      mode,
      startMonth: sm,
      endMonth: em,
      year,
      sub: 0,
      label: `${year}年（暦年）`,
      shortLabel: `${year}年`,
      rangeText: formatYmRange(startYm, endYm),
      isCurrent: year === nowYm.year,
      startYm,
      endYm,
      buckets: buildBuckets(startYm, endYm),
    };
  }

  // mode === 'month'
  const year = params.year && Number.isFinite(params.year) ? Math.floor(params.year) : nowYm.year;
  const month =
    params.sub && params.sub >= 1 && params.sub <= 12 ? Math.floor(params.sub) : nowYm.month;
  const startYm: YearMonth = { year, month };
  const endYm: YearMonth = { year, month };
  return {
    mode: 'month',
    startMonth: sm,
    endMonth: em,
    year,
    sub: month,
    label: `${year}年${month}月`,
    shortLabel: `${year}年${month}月`,
    rangeText: formatYmRange(startYm, endYm),
    isCurrent: year === nowYm.year && month === nowYm.month,
    startYm,
    endYm,
    buckets: buildBuckets(startYm, endYm),
  };
}

/** 前の期間・次の期間のパラメータを計算（ステッパー ◀ / ▶ 用） */
export function stepPeriod(
  mode: PeriodMode,
  year: number,
  sub: number,
  delta: -1 | 1
): { year: number; sub: number } {
  if (mode === 'fiscal_year' || mode === 'calendar_year') {
    return { year: year + delta, sub: 0 };
  }
  if (mode === 'half') {
    const idx = year * 2 + (sub - 1) + delta;
    return { year: Math.floor(idx / 2), sub: ((idx % 2) + 2) % 2 + 1 };
  }
  if (mode === 'quarter') {
    const idx = year * 4 + (sub - 1) + delta;
    return { year: Math.floor(idx / 4), sub: ((idx % 4) + 4) % 4 + 1 };
  }
  if (mode === 'month') {
    const idx = year * 12 + (sub - 1) + delta;
    return { year: Math.floor(idx / 12), sub: ((idx % 12) + 12) % 12 + 1 };
  }
  return { year, sub };
}
