import { prisma } from '@/lib/prisma';
import { CURRENCIES, DEFAULT_CURRENCY_RATES, convertToJpy } from '@/lib/constants';

export interface CurrencyRateRow {
  code: string;
  name: string;
  symbol: string;
  rateToJpy: number;
  isBase: boolean;
  updatedBy: string | null;
  updatedAt: Date;
}

export async function ensureCurrencyRates(): Promise<CurrencyRateRow[]> {
  const existing = await prisma.currencyRate.findMany({
    orderBy: [{ isBase: 'desc' }, { code: 'asc' }],
  });

  const existingCodes = new Set(existing.map((r) => r.code));
  const missing = CURRENCIES.filter((c) => !existingCodes.has(c.code));

  if (missing.length > 0) {
    for (const c of missing) {
      await prisma.currencyRate.upsert({
        where: { code: c.code },
        create: {
          code: c.code,
          name: c.name,
          symbol: c.symbol,
          rateToJpy: c.defaultRateToJpy,
          isBase: c.isBase,
          updatedBy: 'システム初期設定',
        },
        update: {},
      });
    }
    return prisma.currencyRate.findMany({
      orderBy: [{ isBase: 'desc' }, { code: 'asc' }],
    });
  }

  return existing;
}

export async function getCurrencyRateMap(): Promise<Record<string, number>> {
  try {
    const rows = await ensureCurrencyRates();
    const map: Record<string, number> = { ...DEFAULT_CURRENCY_RATES };
    for (const r of rows) {
      map[r.code] = r.rateToJpy;
    }
    map.JPY = 1;
    return map;
  } catch {
    return { ...DEFAULT_CURRENCY_RATES };
  }
}

export { convertToJpy };
