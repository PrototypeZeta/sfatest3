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
  gaMeasurementId: string | null; // DB保存値 (null=未設定/環境変数フォールバック, ""=明示OFF, "G-..."/"GTM-..."=設定済)
  effectiveGaMeasurementId: string | null; // 実際に有効な測定ID
  envGaMeasurementId: string | null; // 環境変数側のデフォルト測定ID
  updatedBy: string | null;
  updatedAt: string;
}

export function normalizeTrackingId(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().toUpperCase();
  if (/^(G-[A-Z0-9]{4,20}|GTM-[A-Z0-9]{4,20})$/.test(trimmed)) {
    return trimmed;
  }
  return null;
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
  const envId = normalizeTrackingId(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID);

  // DB値が "" の場合は明示的にOFF、null の場合は環境変数にフォールバック
  const effectiveId =
    row.gaMeasurementId === ''
      ? null
      : normalizeTrackingId(row.gaMeasurementId) ?? envId;

  return {
    id: row.id,
    startMonth,
    endMonth: getEndMonth(startMonth),
    chartAmountUnit: normalizeChartAmountUnit(row.chartAmountUnit),
    gaMeasurementId: row.gaMeasurementId,
    effectiveGaMeasurementId: effectiveId,
    envGaMeasurementId: envId,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt.toISOString(),
  };
}
