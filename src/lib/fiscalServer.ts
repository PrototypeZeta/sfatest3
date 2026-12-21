import { prisma } from './prisma';
import {
  ChartAmountUnit,
  getEndMonth,
  normalizeChartAmountUnit,
  normalizeStartMonth,
} from './fiscal';

export interface FiscalConfigDto {
  id: string;
  startMonth: number;
  endMonth: number;
  chartAmountUnit: ChartAmountUnit;
  updatedBy: string | null;
  updatedAt: string;
}

export async function ensureFiscalConfig(): Promise<FiscalConfigDto> {
  const row = await prisma.fiscalConfig.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      startMonth: 1,
      chartAmountUnit: 'THOUSAND',
    },
  });
  const startMonth = normalizeStartMonth(row.startMonth);
  return {
    id: row.id,
    startMonth,
    endMonth: getEndMonth(startMonth),
    chartAmountUnit: normalizeChartAmountUnit(row.chartAmountUnit),
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt.toISOString(),
  };
}
