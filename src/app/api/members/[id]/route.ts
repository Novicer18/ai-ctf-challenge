import { NextResponse, type NextRequest } from "next/server";
import { getPublicMemberById } from "@/lib/member-service";

export const dynamic = "force-dynamic";

/** Public single-member lookup. Uses the SAFE service method - never returns the secret. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const member = await getPublicMemberById(id);
  if (!member) return NextResponse.json({ error: "Member not found." }, { status: 404 });
  return NextResponse.json({ member });
}
