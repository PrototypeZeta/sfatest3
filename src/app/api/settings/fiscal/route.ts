import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';
import { ensureFiscalConfig } from '@/lib/fiscalServer';
import { getEndMonth, getStartMonthFromEndMonth } from '@/lib/fiscal';

export async function GET() {
  const config = await ensureFiscalConfig();
  return NextResponse.json(config);
}

export async function PATCH(request: NextRequest) {
  const session = await getSessionUser();
  if (!session || !canDeleteRecords(session.role)) {
    return NextResponse.json(
      { error: '決算期設定の変更権限（ADMIN / MANAGER）がありません' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  let startMonth: number | null = null;

  if (body.startMonth !== undefined && body.startMonth !== null) {
    const sm = Math.floor(Number(body.startMonth));
    if (Number.isFinite(sm) && sm >= 1 && sm <= 12) {
      startMonth = sm;
    }
  } else if (body.endMonth !== undefined && body.endMonth !== null) {
    const em = Math.floor(Number(body.endMonth));
    if (Number.isFinite(em) && em >= 1 && em <= 12) {
      startMonth = getStartMonthFromEndMonth(em);
    }
  }

  if (startMonth === null) {
    return NextResponse.json(
      { error: '期首月または決算月は 1〜12 の整数で指定してください' },
      { status: 400 }
    );
  }

  const updated = await prisma.fiscalConfig.upsert({
    where: { id: 'default' },
    update: {
      startMonth,
      updatedBy: session.name,
    },
    create: {
      id: 'default',
      startMonth,
      updatedBy: session.name,
    },
  });

  return NextResponse.json({
    id: updated.id,
    startMonth: updated.startMonth,
    endMonth: getEndMonth(updated.startMonth),
    updatedBy: updated.updatedBy,
    updatedAt: updated.updatedAt.toISOString(),
  });
}
