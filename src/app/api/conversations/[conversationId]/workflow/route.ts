import { auth } from "@/auth";
import { canViewConversation } from "@/lib/conversation-access";
import { getProductionWorkflow } from "@/lib/production-workflow";
import { NextResponse } from "next/server";

type RouteContext = { params: Promise<{ conversationId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { conversationId } = await params;
  if (!(await canViewConversation(conversationId, session.user.id, session.user.role))) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const workflow = await getProductionWorkflow(conversationId);
  if (!workflow) return NextResponse.json({ error: "Workflow not found." }, { status: 404 });
  return NextResponse.json({ workflow }, { headers: { "Cache-Control": "no-store" } });
}
