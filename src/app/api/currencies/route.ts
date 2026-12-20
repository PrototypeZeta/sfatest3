import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureCurrencyRates } from '@/lib/currency';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';

export async function GET() {
  const rates = await ensureCurrencyRates();
  return NextResponse.json(rates);
}

export async function PATCH(request: NextRequest) {
  const session = await getSessionUser();
  if (!session || !canDeleteRecords(session.role)) {
    return NextResponse.json(
      { error: '為替レートの変更権限（ADMIN / MANAGER）がありません' },
      { status: 403 }
    );
  }

  const body = await request.json();
  const updates: Array<{ code: string; rateToJpy: number }> = Array.isArray(body.rates)
    ? body.rates
    : body.code
    ? [{ code: body.code, rateToJpy: Number(body.rateToJpy) }]
    : [];

  if (updates.length === 0) {
    return NextResponse.json({ error: '更新対象の為替レートが指定されていません' }, { status: 400 });
  }

  await ensureCurrencyRates();

  for (const item of updates) {
    if (item.code === 'JPY') continue; // base currency is always 1
    const rate = Number(item.rateToJpy);
    if (!Number.isFinite(rate) || rate <= 0) {
      return NextResponse.json(
        { error: `${item.code} の換算レートは正の数値を入力してください` },
        { status: 400 }
      );
    }
    await prisma.currencyRate.update({
      where: { code: item.code },
      data: {
        rateToJpy: Math.round(rate * 100) / 100,
        updatedBy: session.name,
      },
    });
  }

  const latest = await ensureCurrencyRates();
  return NextResponse.json(latest);
}
