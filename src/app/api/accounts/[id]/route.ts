import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const account = await prisma.account.findUnique({
    where: { id },
    include: {
      owner: true,
      parentAccount: true,
      childAccounts: true,
      distributorAccount: { select: { id: true, code: true, name: true, accountCategory: true } },
      repAccount: { select: { id: true, code: true, name: true, accountCategory: true } },
      emsAccount: { select: { id: true, code: true, name: true, accountCategory: true } },
      distributedAccounts: { select: { id: true, code: true, name: true, accountCategory: true } },
      repAccounts: { select: { id: true, code: true, name: true, accountCategory: true } },
      emsAccounts: { select: { id: true, code: true, name: true, accountCategory: true } },
      contacts: { orderBy: [{ isKeyPerson: 'desc' }, { createdAt: 'desc' }] },
      projects: {
        include: {
          owner: true,
          opportunities: {
            include: { owner: true },
            orderBy: { updatedAt: 'desc' },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
      opportunities: {
        include: { owner: true, project: { select: { id: true, code: true, name: true, status: true } } },
        orderBy: { updatedAt: 'desc' },
      },
      activities: {
        include: { owner: true, opportunity: true, attachments: true },
        orderBy: { activityDate: 'desc' },
      },
      quotes: { include: { items: true, opportunity: true }, orderBy: { issueDate: 'desc' } },
      attachments: {
        include: { uploadedBy: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  return NextResponse.json(account);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();

  const cleanRel = (val: unknown) => {
    if (typeof val !== 'string' || !val.trim() || val === id) return null;
    return val.trim();
  };

  const updated = await prisma.account.update({
    where: { id },
    data: {
      ...(body.erpCode !== undefined ? { erpCode: body.erpCode?.trim() || null } : {}),
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.nameEn !== undefined ? { nameEn: body.nameEn || null } : {}),
      ...(body.nameKana !== undefined ? { nameKana: body.nameKana || null } : {}),
      ...(body.shortName !== undefined ? { shortName: body.shortName || null } : {}),
      ...(body.accountCategory !== undefined ? { accountCategory: body.accountCategory } : {}),
      ...(body.salesChannel !== undefined ? { salesChannel: body.salesChannel } : {}),
      ...(body.accountStatus !== undefined ? { accountStatus: body.accountStatus } : {}),
      ...(body.country !== undefined ? { country: body.country || null } : {}),
      ...(body.currency !== undefined ? { currency: body.currency || 'JPY' } : {}),
      ...(body.industry !== undefined ? { industry: body.industry || null } : {}),
      ...(body.rank !== undefined ? { rank: body.rank } : {}),
      ...(body.monthlyVisitTarget !== undefined
        ? {
            monthlyVisitTarget:
              body.monthlyVisitTarget !== '' && body.monthlyVisitTarget !== null
                ? Number(body.monthlyVisitTarget)
                : null,
          }
        : {}),
      ...(body.phone !== undefined ? { phone: body.phone || null } : {}),
      ...(body.website !== undefined ? { website: body.website || null } : {}),
      ...(body.address !== undefined ? { address: body.address || null } : {}),
      ...(body.description !== undefined ? { description: body.description || null } : {}),
      ...(body.ownerId !== undefined ? { ownerId: body.ownerId || null } : {}),
      ...(body.parentAccountId !== undefined
        ? { parentAccountId: cleanRel(body.parentAccountId) }
        : {}),
      ...(body.distributorAccountId !== undefined
        ? { distributorAccountId: cleanRel(body.distributorAccountId) }
        : {}),
      ...(body.repAccountId !== undefined ? { repAccountId: cleanRel(body.repAccountId) } : {}),
      ...(body.emsAccountId !== undefined ? { emsAccountId: cleanRel(body.emsAccountId) } : {}),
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
  await prisma.account.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
