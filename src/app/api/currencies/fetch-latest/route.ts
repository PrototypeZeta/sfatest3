import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureCurrencyRates } from '@/lib/currency';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';

interface FetchedRates {
  USD: number;
  EUR: number;
  source: string;
  asOf?: string;
}

async function fetchLiveMarketRates(): Promise<FetchedRates> {
  // Primary: Frankfurter (ECB reference rates, free, no API key required)
  try {
    const [usdRes, eurRes] = await Promise.all([
      fetch('https://api.frankfurter.dev/v1/latest?base=USD&symbols=JPY', {
        signal: AbortSignal.timeout(6000),
        cache: 'no-store',
      }),
      fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=JPY', {
        signal: AbortSignal.timeout(6000),
        cache: 'no-store',
      }),
    ]);
    if (usdRes.ok && eurRes.ok) {
      const usdData = await usdRes.json();
      const eurData = await eurRes.json();
      const usdJpy = Number(usdData?.rates?.JPY);
      const eurJpy = Number(eurData?.rates?.JPY);
      if (usdJpy > 0 && eurJpy > 0) {
        return {
          USD: Math.round(usdJpy * 100) / 100,
          EUR: Math.round(eurJpy * 100) / 100,
          source: 'ECB / Frankfurter API',
          asOf: usdData?.date || undefined,
        };
      }
    }
  } catch {
    // fall through to backup provider
  }

  // Fallback: open.er-api.com (free, no API key required)
  const erRes = await fetch('https://open.er-api.com/v6/latest/JPY', {
    signal: AbortSignal.timeout(6000),
    cache: 'no-store',
  });
  if (!erRes.ok) {
    throw new Error('外部為替APIから最新レートを取得できませんでした');
  }
  const erData = await erRes.json();
  const jpyPerUsd = erData?.rates?.USD ? 1 / Number(erData.rates.USD) : 0;
  const jpyPerEur = erData?.rates?.EUR ? 1 / Number(erData.rates.EUR) : 0;
  if (!(jpyPerUsd > 0 && jpyPerEur > 0)) {
    throw new Error('取得した為替レートデータが不正です');
  }
  return {
    USD: Math.round(jpyPerUsd * 100) / 100,
    EUR: Math.round(jpyPerEur * 100) / 100,
    source: 'ExchangeRate-API (Open)',
    asOf: erData?.time_last_update_utc || undefined,
  };
}

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session || !canDeleteRecords(session.role)) {
    return NextResponse.json(
      { error: '最新レートの取得権限（ADMIN / MANAGER）がありません' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const apply = Boolean(body?.apply);

  try {
    const fetched = await fetchLiveMarketRates();
    if (apply) {
      await ensureCurrencyRates();
      await Promise.all([
        prisma.currencyRate.update({
          where: { code: 'USD' },
          data: { rateToJpy: fetched.USD, updatedBy: `${session.name}（最新相場取得）` },
        }),
        prisma.currencyRate.update({
          where: { code: 'EUR' },
          data: { rateToJpy: fetched.EUR, updatedBy: `${session.name}（最新相場取得）` },
        }),
      ]);
      const rates = await ensureCurrencyRates();
      return NextResponse.json({ ...fetched, applied: true, rates });
    }
    return NextResponse.json({ ...fetched, applied: false });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : '最新為替レートの取得に失敗しました。手動入力をご利用ください。',
      },
      { status: 502 }
    );
  }
}
