import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const lead = await prisma.lead.findUnique({ where: { id } });

  if (!lead) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
  }
  if (lead.status === 'CONVERTED') {
    return NextResponse.json({ error: 'Lead already converted' }, { status: 400 });
  }

  const accCount = await prisma.account.count();
  const oppCount = await prisma.opportunity.count();
  const accCode = `ACC-${1001 + accCount}`;
  const oppCode = `OPP-${new Date().getFullYear()}-${String(oppCount + 1).padStart(3, '0')}`;

  const result = await prisma.$transaction(async (tx) => {
    const account = await tx.account.create({
      data: {
        code: accCode,
        name: lead.company,
        currency: lead.currency || 'JPY',
        industry: lead.industry,
        phone: lead.phone,
        ownerId: lead.ownerId,
        description: lead.notes ? `リードより商談化: ${lead.notes}` : 'リードより商談化',
      },
    });

    const contact = await tx.contact.create({
      data: {
        lastName: lead.lastName,
        firstName: lead.firstName,
        title: lead.title,
        email: lead.email,
        phone: lead.phone,
        isKeyPerson: true,
        accountId: account.id,
      },
    });

    const opportunity = await tx.opportunity.create({
      data: {
        code: oppCode,
        name: `${lead.company} 新規導入案件`,
        accountId: account.id,
        ownerId: lead.ownerId,
        businessCategory: 'PRODUCT_SALES',
        dealType: 'SPOT',
        salesType: 'NEW_BUSINESS',
        stage: 'QUALIFICATION',
        probability: 20,
        amount: lead.estimatedAmount ?? 0,
        currency: lead.currency || 'JPY',
        closeDate: new Date(Date.now() + 60 * 86400000),
        description: lead.notes,
      },
    });

    const updatedLead = await tx.lead.update({
      where: { id: lead.id },
      data: {
        status: 'CONVERTED',
        convertedAccountId: account.id,
        convertedOppId: opportunity.id,
      },
    });

    return { account, contact, opportunity, lead: updatedLead };
  });

  return NextResponse.json(result);
}
