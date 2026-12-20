import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();
  const updated = await prisma.activity.update({
    where: { id },
    data: {
      ...(body.type !== undefined ? { type: body.type } : {}),
      ...(body.subject !== undefined ? { subject: body.subject } : {}),
      ...(body.description !== undefined ? { description: body.description || null } : {}),
      ...(body.attendees !== undefined ? { attendees: body.attendees || null } : {}),
      ...(body.companions !== undefined ? { companions: body.companions || null } : {}),
      ...(body.activityDate !== undefined
        ? { activityDate: body.activityDate ? new Date(body.activityDate) : new Date() }
        : {}),
      ...(body.nextActionDate !== undefined
        ? { nextActionDate: body.nextActionDate ? new Date(body.nextActionDate) : null }
        : {}),
      ...(body.accountId !== undefined ? { accountId: body.accountId || null } : {}),
      ...(body.opportunityId !== undefined ? { opportunityId: body.opportunityId || null } : {}),
      ...(body.ownerId !== undefined ? { ownerId: body.ownerId || null } : {}),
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
  await prisma.activity.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
