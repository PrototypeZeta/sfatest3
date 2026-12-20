import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();

  const updated = await prisma.product.update({
    where: { id },
    data: {
      ...(body.code !== undefined ? { code: body.code.trim() } : {}),
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.category !== undefined ? { category: body.category || '一般製品' } : {}),
      ...(body.series !== undefined ? { series: body.series || null } : {}),
      ...(body.unitPrice !== undefined ? { unitPrice: Number(body.unitPrice) || 0 } : {}),
      ...(body.currency !== undefined ? { currency: body.currency || 'JPY' } : {}),
      ...(body.unit !== undefined ? { unit: body.unit || '式' } : {}),
      ...(body.specSummary !== undefined ? { specSummary: body.specSummary || null } : {}),
      ...(body.active !== undefined ? { active: Boolean(body.active) } : {}),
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
  await prisma.product.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
