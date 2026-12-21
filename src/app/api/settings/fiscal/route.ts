import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';
import { ensureFiscalConfig } from '@/lib/fiscalServer';
import {
  ChartAmountUnit,
  getEndMonth,
  getStartMonthFromEndMonth,
  normalizeChartAmountUnit,
} from '@/lib/fiscal';

const VALID_UNITS: ChartAmountUnit[] = ['THOUSAND', 'MILLION', 'MAN_OKU', 'YEN'];

export async function GET() {
  const config = await ensureFiscalConfig();
  return NextResponse.json(config);
}

export async function PATCH(request: NextRequest) {
  const session = await getSessionUser();
  if (!session || !canDeleteRecords(session.role)) {
    return NextResponse.json(
      { error: '各種基準設定の変更権限（ADMIN / MANAGER）がありません' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const current = await ensureFiscalConfig();

  let startMonth = current.startMonth;
  if (body.startMonth !== undefined && body.startMonth !== null) {
    const sm = Math.floor(Number(body.startMonth));
    if (!Number.isFinite(sm) || sm < 1 || sm > 12) {
      return NextResponse.json(
        { error: '期首月は 1〜12 の整数で指定してください' },
        { status: 400 }
      );
    }
    startMonth = sm;
  } else if (body.endMonth !== undefined && body.endMonth !== null) {
    const em = Math.floor(Number(body.endMonth));
    if (!Number.isFinite(em) || em < 1 || em > 12) {
      return NextResponse.json(
        { error: '決算月は 1〜12 の整数で指定してください' },
        { status: 400 }
      );
    }
    startMonth = getStartMonthFromEndMonth(em);
  }

  let chartAmountUnit: ChartAmountUnit = current.chartAmountUnit;
  if (body.chartAmountUnit !== undefined && body.chartAmountUnit !== null) {
    if (!VALID_UNITS.includes(body.chartAmountUnit as ChartAmountUnit)) {
      return NextResponse.json(
        { error: 'グラフ金額表示単位の指定が不正です' },
        { status: 400 }
      );
    }
    chartAmountUnit = body.chartAmountUnit as ChartAmountUnit;
  }

  const updated = await prisma.fiscalConfig.upsert({
    where: { id: 'default' },
    update: {
      startMonth,
      chartAmountUnit,
      updatedBy: session.name,
    },
    create: {
      id: 'default',
      startMonth,
      chartAmountUnit,
      updatedBy: session.name,
    },
  });

  return NextResponse.json({
    id: updated.id,
    startMonth: updated.startMonth,
    endMonth: getEndMonth(updated.startMonth),
    chartAmountUnit: normalizeChartAmountUnit(updated.chartAmountUnit),
    updatedBy: updated.updatedBy,
    updatedAt: updated.updatedAt.toISOString(),
  });
}
