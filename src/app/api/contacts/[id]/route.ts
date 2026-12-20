import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();

  const updated = await prisma.contact.update({
    where: { id },
    data: {
      ...(body.accountId !== undefined ? { accountId: body.accountId } : {}),
      ...(body.lastName !== undefined ? { lastName: body.lastName } : {}),
      ...(body.firstName !== undefined ? { firstName: body.firstName ?? '' } : {}),
      ...(body.department !== undefined ? { department: body.department || null } : {}),
      ...(body.title !== undefined ? { title: body.title || null } : {}),
      ...(body.email !== undefined ? { email: body.email || null } : {}),
      ...(body.phone !== undefined ? { phone: body.phone || null } : {}),
      ...(body.isKeyPerson !== undefined ? { isKeyPerson: Boolean(body.isKeyPerson) } : {}),
      ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
    },
    include: { account: { select: { id: true, name: true } } },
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
  await prisma.contact.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
