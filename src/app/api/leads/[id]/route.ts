import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();
  const updated = await prisma.lead.update({
    where: { id },
    data: {
      ...(body.company !== undefined ? { company: body.company } : {}),
      ...(body.lastName !== undefined ? { lastName: body.lastName } : {}),
      ...(body.firstName !== undefined ? { firstName: body.firstName } : {}),
      ...(body.title !== undefined ? { title: body.title || null } : {}),
      ...(body.email !== undefined ? { email: body.email || null } : {}),
      ...(body.phone !== undefined ? { phone: body.phone || null } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.rating !== undefined ? { rating: body.rating } : {}),
      ...(body.source !== undefined ? { source: body.source } : {}),
      ...(body.estimatedAmount !== undefined
        ? { estimatedAmount: body.estimatedAmount ? Number(body.estimatedAmount) : null }
        : {}),
      ...(body.currency !== undefined ? { currency: body.currency || 'JPY' } : {}),
      ...(body.industry !== undefined ? { industry: body.industry || null } : {}),
      ...(body.ownerId !== undefined ? { ownerId: body.ownerId || null } : {}),
      ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
    },
  });
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session || !canDeleteRecords(session.role)) {
    return NextResponse.json({ error: '削除権限（ADMIN / MANAGER）がありません' }, { status: 403 });
  }
  const { id } = await context.params;
  await prisma.lead.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
