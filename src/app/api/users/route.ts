import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canManageUsers, getSessionUser, hashPassword } from '@/lib/auth';

export async function GET(request: NextRequest) {
  const includeInactive = request.nextUrl.searchParams.get('all') === 'true';
  const users = await prisma.user.findMany({
    where: includeInactive ? undefined : { active: true },
    select: {
      id: true,
      code: true,
      name: true,
      email: true,
      department: true,
      responsibilitySummary: true,
      role: true,
      active: true,
      createdAt: true,
    },
    orderBy: { code: 'asc' },
  });
  return NextResponse.json(users);
}

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session || !canManageUsers(session.role)) {
    return NextResponse.json({ error: '管理者権限が必要です' }, { status: 403 });
  }

  const body = await request.json();
  const count = await prisma.user.count();
  const code = body.code?.trim() || `EMP-${String(count + 1).padStart(3, '0')}`;

  const created = await prisma.user.create({
    data: {
      code,
      name: body.name,
      email: (body.email || '').trim().toLowerCase(),
      passwordHash: hashPassword(body.password || 'password123'),
      department: body.department || '営業部',
      responsibilitySummary:
        typeof body.responsibilitySummary === 'string' && body.responsibilitySummary.trim()
          ? body.responsibilitySummary.trim()
          : null,
      role: body.role || 'SALES',
      active: true,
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

  return NextResponse.json(created, { status: 201 });
}
