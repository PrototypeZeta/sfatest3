export type GroupByMode =
  | 'month'
  | 'quarter'
  | 'half'
  | 'fiscal_year'
  | 'calendar_year';

export type ChartAmountUnit = 'THOUSAND' | 'MILLION' | 'MAN_OKU' | 'YEN';

export const CHART_AMOUNT_UNITS: Array<{
  key: ChartAmountUnit;
  label: string;
  shortLabel: string;
  unitHeader: string;
  description: string;
  badge?: string;
}> = [
  {
    key: 'THOUSAND',
    label: '千円',
    shortLabel: '千円',
    unitHeader: '単位：千円',
    description: '管理会計・部門別予算管理の標準表記（例：80,980）',
    badge: '標準',
  },
  {
    key: 'MILLION',
    label: '百万円',
    shortLabel: '百万円',
    unitHeader: '単位：百万円',
    description: '経営会議・決算資料向けのコンパクト表記（例：81.0）',
    badge: '経営向け',
  },
  {
    key: 'MAN_OKU',
    label: '万 / 億（自動）',
    shortLabel: '万/億',
    unitHeader: '単位：万・億（円）',
    description: '金額規模に応じて「万」「億」を自動切替（例：¥8,098万）',
  },
  {
    key: 'YEN',
    label: '円（そのまま）',
    shortLabel: '円',
    unitHeader: '単位：円',
    description: '端数まで省略せず円単位で表記（例：¥80,980,000）',
  },
];

export function normalizeChartAmountUnit(value: string | null | undefined): ChartAmountUnit {
  if (value === 'THOUSAND' || value === 'MILLION' || value === 'MAN_OKU' || value === 'YEN') {
    return value;
  }
  return 'THOUSAND';
}

export function getChartAmountUnitMeta(unit: string | null | undefined) {
  const normalized = normalizeChartAmountUnit(unit);
  return CHART_AMOUNT_UNITS.find((u) => u.key === normalized) ?? CHART_AMOUNT_UNITS[0];
}

export function formatChartAmount(
  amount: number,
  unit: ChartAmountUnit,
  options?: { isAxis?: boolean }
): string {
  const isAxis = options?.isAxis ?? false;
  if (unit === 'THOUSAND') {
    if (amount === 0) return '0';
    return Math.round(amount / 1_000).toLocaleString('ja-JP');
  }
  if (unit === 'MILLION') {
    if (amount === 0) return '0';
    const val = amount / 1_000_000;
    if (isAxis) {
      return Number.isInteger(val)
        ? val.toLocaleString('ja-JP')
        : val.toLocaleString('ja-JP', { maximumFractionDigits: 1 });
    }
    return val.toLocaleString('ja-JP', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  if (unit === 'YEN') {
    return `¥${Math.round(amount).toLocaleString('ja-JP')}`;
  }
  // MAN_OKU
  if (amount <= 0) return '¥0';
  if (amount >= 100_000_000) {
    const oku = amount / 100_000_000;
    return `¥${Number.isInteger(oku) ? oku : oku.toFixed(1)}億`;
  }
  if (amount >= 10_000) {
    return `¥${Math.round(amount / 10_000).toLocaleString('ja-JP')}万`;
  }
  return `¥${Math.round(amount).toLocaleString('ja-JP')}`;
}

export type RangePreset =
  | 'current_term'
  | 'prev_term'
  | 'recent_3_terms'
  | 'recent_3_years'
  | 'current_year'
  | 'all'
  | 'custom';

export interface YearMonth {
  year: number;
  month: number; // 1..12
}

export interface ComparisonBucket {
  key: string;
  label: string;
  fullLabel: string;
  rangeText: string;
  startYm: YearMonth;
  endYm: YearMonth;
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
  const month = (((index % 12) + 12) % 12) + 1;
  return { year, month };
}

export function addMonths(ym: YearMonth, delta: number): YearMonth {
  return indexToYm(ymToIndex(ym) + delta);
}

export function formatYmParam(ym: YearMonth): string {
  return `${ym.year}-${String(ym.month).padStart(2, '0')}`;
}

export function parseYmParam(value: string | null | undefined): YearMonth | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{1,2})$/.exec(value.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (!Number.isFinite(year) || year < 1990 || year > 2100) return null;
  if (!Number.isFinite(month) || month < 1 || month > 12) return null;
  return { year, month };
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

/** 指定年月が属する期の「終了年（決算年）」を返す */
export function getFiscalEndYearFromYm(ym: YearMonth, startMonth: number): number {
  const sm = normalizeStartMonth(startMonth);
  if (sm === 1) return ym.year;
  // 例: 3月始まり(2月決算): 2026/03 -> 2027年2月期, 2026/02 -> 2026年2月期
  return ym.month >= sm ? ym.year + 1 : ym.year;
}

/** 指定日時が属する期の「終了年（決算年）」を返す */
export function getFiscalEndYear(date: Date, startMonth: number): number {
  return getFiscalEndYearFromYm(toJstYearMonth(date), startMonth);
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

/** 短縮表記の期名（例: 27/2期） */
export function formatShortFiscalTerm(endYear: number, startMonth: number): string {
  const endMonth = getEndMonth(startMonth);
  return `${String(endYear).slice(-2)}/${endMonth}期`;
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

/** プリセットから From〜To の年月範囲を解決 */
export function getPresetRange(
  preset: Exclude<RangePreset, 'custom'>,
  startMonth: number,
  now = new Date()
): { startYm: YearMonth | null; endYm: YearMonth | null; label: string } {
  const sm = normalizeStartMonth(startMonth);
  const nowYm = toJstYearMonth(now);
  const currentEndYear = getFiscalEndYearFromYm(nowYm, sm);

  if (preset === 'all') {
    return { startYm: null, endYm: null, label: '全期間' };
  }
  if (preset === 'current_term') {
    const { startYm, endYm } = getFiscalTermBounds(currentEndYear, sm);
    return {
      startYm,
      endYm,
      label: formatFiscalTermLabel(currentEndYear, sm),
    };
  }
  if (preset === 'prev_term') {
    const { startYm, endYm } = getFiscalTermBounds(currentEndYear - 1, sm);
    return {
      startYm,
      endYm,
      label: formatFiscalTermLabel(currentEndYear - 1, sm),
    };
  }
  if (preset === 'recent_3_terms') {
    const first = getFiscalTermBounds(currentEndYear - 2, sm);
    const last = getFiscalTermBounds(currentEndYear, sm);
    return {
      startYm: first.startYm,
      endYm: last.endYm,
      label: `${formatFiscalTermLabel(currentEndYear - 2, sm)}〜${formatFiscalTermLabel(currentEndYear, sm)}`,
    };
  }
  if (preset === 'recent_3_years') {
    return {
      startYm: { year: nowYm.year - 2, month: 1 },
      endYm: { year: nowYm.year, month: 12 },
      label: `${nowYm.year - 2}年〜${nowYm.year}年`,
    };
  }
  // current_year
  return {
    startYm: { year: nowYm.year, month: 1 },
    endYm: { year: nowYm.year, month: 12 },
    label: `${nowYm.year}年（暦年）`,
  };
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

export function normalizeGroupBy(value: string | null | undefined): GroupByMode {
  const valid: GroupByMode[] = ['month', 'quarter', 'half', 'fiscal_year', 'calendar_year'];
  if (value && valid.includes(value as GroupByMode)) {
    return value as GroupByMode;
  }
  return 'month';
}

export function getGroupByLabel(groupBy: GroupByMode): string {
  switch (groupBy) {
    case 'month':
      return '月別比較';
    case 'quarter':
      return '四半期別比較';
    case 'half':
      return '半期別比較';
    case 'fiscal_year':
      return '期別比較';
    case 'calendar_year':
      return '年別比較（暦年）';
  }
}

/** 任意の年月がどの比較バケットキーに属するかを返す */
export function getBucketKeyForYm(
  ym: YearMonth,
  groupBy: GroupByMode,
  startMonth: number
): string {
  const sm = normalizeStartMonth(startMonth);
  if (groupBy === 'month') {
    return formatYmParam(ym);
  }
  if (groupBy === 'calendar_year') {
    return `CY-${ym.year}`;
  }
  const endYear = getFiscalEndYearFromYm(ym, sm);
  if (groupBy === 'fiscal_year') {
    return `FY-${endYear}`;
  }
  const offset = getFiscalMonthOffset(ym.month, sm);
  if (groupBy === 'half') {
    const h = offset < 6 ? 1 : 2;
    return `FY-${endYear}-H${h}`;
  }
  // quarter
  const q = Math.floor(offset / 3) + 1;
  return `FY-${endYear}-Q${q}`;
}

/** 指定の From〜To 年月範囲と集計単位から比較バケット一覧を生成 */
export function buildComparisonBuckets(
  groupBy: GroupByMode,
  startYm: YearMonth,
  endYm: YearMonth,
  startMonth: number
): ComparisonBucket[] {
  const sm = normalizeStartMonth(startMonth);
  let sIdx = ymToIndex(startYm);
  const eIdx = ymToIndex(endYm);
  if (sIdx > eIdx) return [];

  if (groupBy === 'month') {
    // 視認性のため最大36ヶ月分まで（超える場合は新しい側から36ヶ月）
    if (eIdx - sIdx + 1 > 36) {
      sIdx = eIdx - 35;
    }
    const clampedStart = indexToYm(sIdx);
    const spansYears = clampedStart.year !== endYm.year;
    const buckets: ComparisonBucket[] = [];
    for (let idx = sIdx; idx <= eIdx; idx++) {
      const ym = indexToYm(idx);
      buckets.push({
        key: formatYmParam(ym),
        label: spansYears ? `${String(ym.year).slice(-2)}/${ym.month}月` : `${ym.month}月`,
        fullLabel: `${ym.year}年${ym.month}月`,
        rangeText: formatYmRange(ym, ym),
        startYm: ym,
        endYm: ym,
      });
    }
    return buckets;
  }

  if (groupBy === 'calendar_year') {
    const buckets: ComparisonBucket[] = [];
    for (let y = startYm.year; y <= endYm.year; y++) {
      const bStart: YearMonth = { year: y, month: 1 };
      const bEnd: YearMonth = { year: y, month: 12 };
      buckets.push({
        key: `CY-${y}`,
        label: `${y}年`,
        fullLabel: `${y}年（暦年）`,
        rangeText: formatYmRange(bStart, bEnd),
        startYm: bStart,
        endYm: bEnd,
      });
    }
    return buckets;
  }

  const startFiscalEndYear = getFiscalEndYearFromYm(startYm, sm);
  const endFiscalEndYear = getFiscalEndYearFromYm(endYm, sm);
  const spansMultipleTerms = startFiscalEndYear !== endFiscalEndYear;

  if (groupBy === 'fiscal_year') {
    const buckets: ComparisonBucket[] = [];
    for (let fy = startFiscalEndYear; fy <= endFiscalEndYear; fy++) {
      const bounds = getFiscalTermBounds(fy, sm);
      const termLabel = formatFiscalTermLabel(fy, sm);
      buckets.push({
        key: `FY-${fy}`,
        label: termLabel,
        fullLabel: termLabel,
        rangeText: formatYmRange(bounds.startYm, bounds.endYm),
        startYm: bounds.startYm,
        endYm: bounds.endYm,
      });
    }
    return buckets;
  }

  if (groupBy === 'half') {
    const buckets: ComparisonBucket[] = [];
    for (let fy = startFiscalEndYear; fy <= endFiscalEndYear; fy++) {
      const termBounds = getFiscalTermBounds(fy, sm);
      const termLabel = formatFiscalTermLabel(fy, sm);
      const shortTerm = formatShortFiscalTerm(fy, sm);
      for (const h of [1, 2]) {
        const hStart = addMonths(termBounds.startYm, (h - 1) * 6);
        const hEnd = addMonths(hStart, 5);
        // 範囲と重ならない半期はスキップ
        if (ymToIndex(hEnd) < sIdx || ymToIndex(hStart) > eIdx) continue;
        const hName = h === 1 ? '上期' : '下期';
        buckets.push({
          key: `FY-${fy}-H${h}`,
          label: spansMultipleTerms
            ? `${shortTerm} ${hName}`
            : `${hName} (${hStart.month}-${hEnd.month}月)`,
          fullLabel: `${termLabel} ${hName}（${hStart.month}〜${hEnd.month}月）`,
          rangeText: formatYmRange(hStart, hEnd),
          startYm: hStart,
          endYm: hEnd,
        });
      }
    }
    return buckets;
  }

  // quarter
  const buckets: ComparisonBucket[] = [];
  for (let fy = startFiscalEndYear; fy <= endFiscalEndYear; fy++) {
    const termBounds = getFiscalTermBounds(fy, sm);
    const termLabel = formatFiscalTermLabel(fy, sm);
    const shortTerm = formatShortFiscalTerm(fy, sm);
    for (const q of [1, 2, 3, 4]) {
      const qStart = addMonths(termBounds.startYm, (q - 1) * 3);
      const qEnd = addMonths(qStart, 2);
      if (ymToIndex(qEnd) < sIdx || ymToIndex(qStart) > eIdx) continue;
      buckets.push({
        key: `FY-${fy}-Q${q}`,
        label: spansMultipleTerms
          ? `${shortTerm} Q${q}`
          : `Q${q} (${qStart.month}-${qEnd.month}月)`,
        fullLabel: `${termLabel} Q${q}（${qStart.month}〜${qEnd.month}月）`,
        rangeText: formatYmRange(qStart, qEnd),
        startYm: qStart,
        endYm: qEnd,
      });
    }
  }
  return buckets;
}
