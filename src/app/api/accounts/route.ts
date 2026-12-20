import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q')?.trim();
  const accountCategory = request.nextUrl.searchParams.get('accountCategory');
  const salesChannel = request.nextUrl.searchParams.get('salesChannel');
  const accountStatus = request.nextUrl.searchParams.get('accountStatus');

  const accounts = await prisma.account.findMany({
    where: {
      ...(accountCategory && accountCategory !== 'ALL' ? { accountCategory } : {}),
      ...(salesChannel && salesChannel !== 'ALL' ? { salesChannel } : {}),
      ...(accountStatus && accountStatus !== 'ALL' ? { accountStatus } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { nameEn: { contains: q } },
              { nameKana: { contains: q } },
              { shortName: { contains: q } },
              { code: { contains: q } },
              { erpCode: { contains: q } },
              { industry: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      owner: true,
      parentAccount: { select: { id: true, code: true, name: true } },
      distributorAccount: { select: { id: true, code: true, name: true } },
      repAccount: { select: { id: true, code: true, name: true } },
      emsAccount: { select: { id: true, code: true, name: true } },
      _count: { select: { contacts: true, opportunities: true, childAccounts: true } },
    },
    orderBy: { code: 'asc' },
  });

  return NextResponse.json(accounts);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const count = await prisma.account.count();
  const code = body.code?.trim() || `ACC-${1001 + count}`;

  const account = await prisma.account.create({
    data: {
      code,
      erpCode: body.erpCode?.trim() || null,
      name: body.name,
      nameEn: body.nameEn || null,
      nameKana: body.nameKana || null,
      shortName: body.shortName || null,
      accountCategory: body.accountCategory || 'SET_MAKER',
      salesChannel: body.salesChannel || 'DIRECT',
      accountStatus: body.accountStatus || 'ACTIVE',
      country: body.country || null,
      currency: body.currency || 'JPY',
      industry: body.industry || null,
      website: body.website || null,
      phone: body.phone || null,
      address: body.address || null,
      employeeCount: body.employeeCount ? Number(body.employeeCount) : null,
      annualRevenue: body.annualRevenue ? Number(body.annualRevenue) : null,
      rank: body.rank || 'B',
      monthlyVisitTarget:
        body.monthlyVisitTarget !== undefined && body.monthlyVisitTarget !== ''
          ? Number(body.monthlyVisitTarget)
          : null,
      description: body.description || null,
      parentAccountId: body.parentAccountId || null,
      distributorAccountId: body.distributorAccountId || null,
      repAccountId: body.repAccountId || null,
      emsAccountId: body.emsAccountId || null,
      ownerId: body.ownerId || null,
    },
    include: {
      owner: true,
      parentAccount: true,
      distributorAccount: { select: { id: true, code: true, name: true } },
      repAccount: { select: { id: true, code: true, name: true } },
      emsAccount: { select: { id: true, code: true, name: true } },
    },
  });

  return NextResponse.json(account, { status: 201 });
}
