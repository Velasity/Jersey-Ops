import { auth } from "@/auth";
import bcrypt from "bcryptjs";
import { ensureProductionDepartments } from "@/lib/production-planning";
import { canAccessAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { Prisma, RoleName, StaffDepartment } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const staffSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
  department: z.nativeEnum(StaffDepartment),
});

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role)) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });

  const [departments, staff] = await Promise.all([
    ensureProductionDepartments(),
    prisma.user.findMany({
      where: { role: RoleName.STAFF },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        active: true,
        staff: { select: { department: { select: { name: true, label: true } } } },
      },
    }),
  ]);
  return NextResponse.json({
    departments: departments.map(({ name, label }) => ({ name, label })),
    staff: staff.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      active: user.active,
      department: user.staff?.department.name ?? null,
      departmentLabel: user.staff?.department.label ?? "No department",
    })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role)) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const parsed = staffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a name, valid email, 12-character password, and department." }, { status: 400 });
  }
  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } });
  if (existing) return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });

  await ensureProductionDepartments();
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  try {
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        role: RoleName.STAFF,
        staff: {
          create: {
            department: { connect: { name: parsed.data.department } },
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        active: true,
        staff: { select: { department: { select: { name: true, label: true } } } },
      },
    });
    return NextResponse.json({
      staff: {
        id: user.id,
        name: user.name,
        email: user.email,
        active: user.active,
        department: user.staff?.department.name ?? null,
        departmentLabel: user.staff?.department.label ?? "No department",
      },
    }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });
    }
    throw error;
  }
}
