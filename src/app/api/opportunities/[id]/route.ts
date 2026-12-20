import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getStageMeta } from '@/lib/constants';
import { canDeleteRecords, getSessionUser } from '@/lib/auth';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const opportunity = await prisma.opportunity.findUnique({
    where: { id },
    include: {
      account: {
        include: {
          contacts: true,
          projects: {
            select: { id: true, code: true, name: true, status: true, parentProjectId: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      },
      project: {
        select: { id: true, code: true, name: true, status: true, targetPeriod: true, parentProjectId: true },
      },
      owner: true,
      activities: {
        include: {
          owner: true,
          attachments: { include: { uploadedBy: { select: { id: true, name: true } } } },
        },
        orderBy: { activityDate: 'desc' },
      },
      quotes: { include: { items: true }, orderBy: { issueDate: 'desc' } },
      attachments: {
        include: { uploadedBy: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!opportunity) {
    return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 });
  }
  return NextResponse.json(opportunity);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();

  let probability = body.probability !== undefined ? Number(body.probability) : undefined;
  if (body.stage && probability === undefined) {
    probability = getStageMeta(body.stage).probability;
  }

  const updated = await prisma.opportunity.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.projectId !== undefined ? { projectId: body.projectId || null } : {}),
      ...(body.businessCategory !== undefined ? { businessCategory: body.businessCategory } : {}),
      ...(body.dealType !== undefined ? { dealType: body.dealType } : {}),
      ...(body.salesType !== undefined ? { salesType: body.salesType } : {}),
      ...(body.stage !== undefined ? { stage: body.stage } : {}),
      ...(probability !== undefined ? { probability } : {}),
      ...(body.amount !== undefined ? { amount: Number(body.amount) } : {}),
      ...(body.currency !== undefined ? { currency: body.currency || 'JPY' } : {}),
      ...(body.rank !== undefined ? { rank: body.rank } : {}),
      ...(body.monthlyVisitTarget !== undefined
        ? {
            monthlyVisitTarget:
              body.monthlyVisitTarget !== '' && body.monthlyVisitTarget !== null
                ? Number(body.monthlyVisitTarget)
                : null,
          }
        : {}),
      ...(body.massProdStartMonth !== undefined
        ? { massProdStartMonth: body.massProdStartMonth || null }
        : {}),
      ...(body.annualVolume !== undefined
        ? {
            annualVolume:
              body.annualVolume !== '' && body.annualVolume !== null
                ? Number(body.annualVolume)
                : null,
          }
        : {}),
      ...(body.competitor !== undefined ? { competitor: body.competitor || null } : {}),
      ...(body.nextStep !== undefined ? { nextStep: body.nextStep || null } : {}),
      ...(body.closeDate !== undefined
        ? { closeDate: body.closeDate ? new Date(body.closeDate) : null }
        : {}),
      ...(body.description !== undefined ? { description: body.description || null } : {}),
    },
    include: { account: true, owner: true },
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
  await prisma.opportunity.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
