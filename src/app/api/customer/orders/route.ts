import { auth } from "@/auth";
import { createOrderForCustomer } from "@/lib/orders";
import { RoleName } from "@prisma/client";
import { NextResponse } from "next/server";

export async function POST() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.user.role !== RoleName.CUSTOMER) {
    return NextResponse.json({ error: "Customer access required." }, { status: 403 });
  }

  const order = await createOrderForCustomer(session.user.id, session.user.name || "Customer");
  return NextResponse.json({ order }, { status: 201 });
}
