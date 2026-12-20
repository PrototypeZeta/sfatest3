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

  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, active: true },
  });
  if (!target) {
    return NextResponse.json({ error: 'ユーザーが見つかりません' }, { status: 404 });
  }

  // Prevent locking out own session
  if (id === session.id && body.active === false) {
    return NextResponse.json(
      { error: 'ログイン中の自分自身のアカウントは無効化できません' },
      { status: 400 }
    );
  }

  // Prevent removing/disabling the last remaining active ADMIN
  const nextActive = body.active !== undefined ? Boolean(body.active) : target.active;
  const nextRole = body.role !== undefined ? body.role : target.role;
  if (target.role === 'ADMIN' && target.active && (!nextActive || nextRole !== 'ADMIN')) {
    const activeAdminCount = await prisma.user.count({
      where: { role: 'ADMIN', active: true },
    });
    if (activeAdminCount <= 1) {
      return NextResponse.json(
        { error: '最後の有効な管理者（ADMIN）は無効化・権限変更できません' },
        { status: 400 }
      );
    }
  }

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
