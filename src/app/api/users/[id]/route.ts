import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canManageUsers, getSessionUser, hashPassword } from '@/lib/auth';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session || !canManageUsers(session.role)) {
    return NextResponse.json({ error: '管理者権限が必要です' }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json();

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.department !== undefined ? { department: body.department } : {}),
      ...(body.responsibilitySummary !== undefined
        ? {
            responsibilitySummary:
              typeof body.responsibilitySummary === 'string' && body.responsibilitySummary.trim()
                ? body.responsibilitySummary.trim()
                : null,
          }
        : {}),
      ...(body.role !== undefined ? { role: body.role } : {}),
      ...(body.active !== undefined ? { active: Boolean(body.active) } : {}),
      ...(body.password ? { passwordHash: hashPassword(body.password) } : {}),
    },
    select: {
      id: true,
      code: true,
      name: true,
      email: true,
      department: true,
      responsibilitySummary: true,
      role: true,
      active: true,
    },
  });

  return NextResponse.json(updated);
}
