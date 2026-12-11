import { NextResponse, type NextRequest } from "next/server";
import { getParticipant } from "@/lib/auth/session";
import { statusOf } from "@/lib/ctf/challenge-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const participant = await getParticipant(req);
  return NextResponse.json({
    status: participant ? statusOf(participant) : { solved: false, solvedAt: null, attempts: 0 },
  });
}
