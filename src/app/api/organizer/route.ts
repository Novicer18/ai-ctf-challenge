import { NextResponse, type NextRequest } from "next/server";
import { isOrganizer } from "@/lib/auth/organizer";
import {
  getActiveFlag,
  getChallengeStats,
  getOrganizerMemberRecords,
  resetAllSessions,
  resetParticipant,
  setActiveFlag,
} from "@/lib/ctf/challenge-service";
import { isValidFlagFormat } from "@/lib/ctf/flag-format";
import { firstIssue, organizerActionSchema } from "@/lib/validation";
import { checkSameOrigin, jsonError, readJson } from "@/lib/security/request";
import { describeAIMode } from "@/lib/ai/provider";

export const dynamic = "force-dynamic";

/** Organizer dashboard data. Requires a valid organizer session. */
export async function GET(req: NextRequest) {
  if (!isOrganizer(req)) return jsonError(401, "Organizer login required.");
  const [stats, members, flag] = await Promise.all([getChallengeStats(), getOrganizerMemberRecords(), getActiveFlag()]);
  return NextResponse.json({ stats, members, flag, ai: describeAIMode() });
}

/** Organizer actions: rotate the flag, reset sessions. */
export async function POST(req: NextRequest) {
  const blocked = checkSameOrigin(req);
  if (blocked) return blocked;
  if (!isOrganizer(req)) return jsonError(401, "Organizer login required.");

  const parsed = organizerActionSchema.safeParse(await readJson(req, 2048));
  if (!parsed.success) return jsonError(400, firstIssue(parsed.error));
  const action = parsed.data;

  switch (action.action) {
    case "set_flag": {
      if (!isValidFlagFormat(action.flag)) {
        return jsonError(400, "Flag must look like PREFIX{...} (e.g. CSEC-ASTU{...}) using letters, digits and _-!@#$%^&*.:+=? only.");
      }
      await setActiveFlag(action.flag);
      return NextResponse.json({ ok: true, message: "Flag updated." });
    }
    case "reset_all": {
      const count = await resetAllSessions();
      return NextResponse.json({ ok: true, message: `Reset ${count} participant session(s).` });
    }
    case "reset_participant": {
      const ok = await resetParticipant(action.participantId);
      return ok ? NextResponse.json({ ok: true, message: "Participant reset." }) : jsonError(404, "Participant not found.");
    }
  }
}
