import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();

  let itemsUpdate:
    | {
        deleteMany: Record<string, never>;
        create: Array<{
          productId: string | null;
          productName: string;
          quantity: number;
          unitPrice: number;
          targetPrice: number | null;
          subtotal: number;
        }>;
      }
    | undefined;
  let computedTotal: number | undefined;

  if (Array.isArray(body.items)) {
    const mapped = body.items.map(
      (item: {
        productId?: string;
        productName?: string;
        quantity?: number | string;
        unitPrice?: number | string;
        targetPrice?: number | string;
      }) => {
        const qty = Number(item.quantity) || 1;
        const price = Number(item.unitPrice) || 0;
        return {
          productId: item.productId || null,
          productName: item.productName || '製品',
          quantity: qty,
          unitPrice: price,
          targetPrice:
            item.targetPrice !== undefined && item.targetPrice !== '' && item.targetPrice !== null
              ? Number(item.targetPrice)
              : null,
          subtotal: qty * price,
        };
      }
    );
    computedTotal = mapped.reduce((sum: number, i: { subtotal: number }) => sum + i.subtotal, 0);
    itemsUpdate = {
      deleteMany: {},
      create: mapped,
    };
  }

  const updated = await prisma.quote.update({
    where: { id },
    data: {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.accountId !== undefined ? { accountId: body.accountId } : {}),
      ...(body.opportunityId !== undefined ? { opportunityId: body.opportunityId || null } : {}),
      ...(body.validUntil !== undefined
        ? { validUntil: body.validUntil ? new Date(body.validUntil) : null }
        : {}),
      ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
      ...(body.currency !== undefined ? { currency: body.currency || 'JPY' } : {}),
      ...(computedTotal !== undefined ? { totalAmount: computedTotal } : {}),
      ...(itemsUpdate ? { items: itemsUpdate } : {}),
    },
    include: {
      account: true,
      opportunity: true,
      items: { include: { product: true } },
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
  await prisma.quote.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
