import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  const status = request.nextUrl.searchParams.get('status');
  const q = request.nextUrl.searchParams.get('q')?.trim();

  const leads = await prisma.lead.findMany({
    where: {
      ...(status && status !== 'ALL' ? { status } : {}),
      ...(q
        ? {
            OR: [
              { company: { contains: q } },
              { lastName: { contains: q } },
              { firstName: { contains: q } },
              { industry: { contains: q } },
            ],
          }
        : {}),
    },
    include: { owner: true },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json(leads);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const lead = await prisma.lead.create({
    data: {
      company: body.company,
      lastName: body.lastName,
      firstName: body.firstName || '',
      title: body.title || null,
      email: body.email || null,
      phone: body.phone || null,
      source: body.source || 'WEB',
      status: body.status || 'NEW',
      rating: body.rating || 'WARM',
      estimatedAmount: body.estimatedAmount ? Number(body.estimatedAmount) : null,
      currency: body.currency || 'JPY',
      industry: body.industry || null,
      notes: body.notes || null,
      ownerId: body.ownerId || null,
    },
    include: { owner: true },
  });
  return NextResponse.json(lead, { status: 201 });
}
