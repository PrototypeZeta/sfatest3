import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';
import { ensureFiscalConfig, normalizeTrackingId } from '@/lib/fiscalServer';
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

  let gaMeasurementId: string | null = current.gaMeasurementId;
  if (body.gaMeasurementId !== undefined) {
    if (body.gaMeasurementId === null) {
      // 環境変数フォールバックへ戻す
      gaMeasurementId = null;
    } else if (typeof body.gaMeasurementId === 'string') {
      const trimmed = body.gaMeasurementId.trim();
      if (trimmed === '') {
        // 明示的に計測OFF
        gaMeasurementId = '';
      } else {
        const normalized = normalizeTrackingId(trimmed);
        if (!normalized) {
          return NextResponse.json(
            {
              error:
                '測定IDは GA4（例: G-B823Q2P86T）または GTM（例: GTM-XXXXXXXX）の形式で入力してください',
            },
            { status: 400 }
          );
        }
        gaMeasurementId = normalized;
      }
    }
  }

  const updated = await prisma.fiscalConfig.upsert({
    where: { id: 'default' },
    update: {
      startMonth,
      chartAmountUnit,
      gaMeasurementId,
      updatedBy: session.name,
    },
    create: {
      id: 'default',
      startMonth,
      chartAmountUnit,
      gaMeasurementId,
      updatedBy: session.name,
    },
  });

  const envId = normalizeTrackingId(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID);
  const effectiveId =
    updated.gaMeasurementId === ''
      ? null
      : normalizeTrackingId(updated.gaMeasurementId) ?? envId;

  return NextResponse.json({
    id: updated.id,
    startMonth: updated.startMonth,
    endMonth: getEndMonth(updated.startMonth),
    chartAmountUnit: normalizeChartAmountUnit(updated.chartAmountUnit),
    gaMeasurementId: updated.gaMeasurementId,
    effectiveGaMeasurementId: effectiveId,
    envGaMeasurementId: envId,
    updatedBy: updated.updatedBy,
    updatedAt: updated.updatedAt.toISOString(),
  });
}
