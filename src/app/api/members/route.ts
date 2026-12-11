import { NextResponse } from "next/server";
import { getPublicMembers } from "@/lib/member-service";

export const dynamic = "force-dynamic";

/** Public directory: harmless fields only (no secret). */
export async function GET() {
  return NextResponse.json({ members: await getPublicMembers() });
}
