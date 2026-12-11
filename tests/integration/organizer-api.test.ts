import { beforeEach, describe, expect, it } from "vitest";
import { GET as dashboard, POST as organizerAction } from "@/app/api/organizer/route";
import { POST as login } from "@/app/api/organizer/session/route";
import { POST as submit } from "@/app/api/challenge/submit/route";
import { GET as getSession } from "@/app/api/session/route";
import { prisma } from "@/lib/database/prisma";
import { cookiesFrom, makeRequest, resetState } from "../helpers";

beforeEach(resetState);

async function organizerCookie() {
  const res = await login(makeRequest("/api/organizer/session", { method: "POST", body: { password: "organizer-test-password-123" } }));
  expect(res.status).toBe(200);
  return cookiesFrom(res);
}

describe("organizer area", () => {
  it("requires authentication", async () => {
    expect((await dashboard(makeRequest("/api/organizer"))).status).toBe(401);
    expect((await organizerAction(makeRequest("/api/organizer", { method: "POST", body: { action: "reset_all" } }))).status).toBe(401);
    // A participant session is not an organizer session.
    const participant = cookiesFrom(await getSession(makeRequest("/api/session")));
    expect((await dashboard(makeRequest("/api/organizer", { cookie: participant }))).status).toBe(401);
  });

  it("rejects a wrong password and rate-limits brute force", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) {
      codes.push((await login(makeRequest("/api/organizer/session", { method: "POST", body: { password: `wrong${i}` } }))).status);
    }
    expect(codes.slice(0, 5).every((c) => c === 401)).toBe(true);
    expect(codes[5]).toBe(429);
  });

  it("shows stats and member records, rotates the flag and resets sessions", async () => {
    const cookie = await organizerCookie();
    const participant = cookiesFrom(await getSession(makeRequest("/api/session")));

    const data = await (await dashboard(makeRequest("/api/organizer", { cookie }))).json();
    expect(data.members).toHaveLength(5);
    expect(data.stats.participants).toBe(1);

    const bad = await organizerAction(makeRequest("/api/organizer", { method: "POST", cookie, body: { action: "set_flag", flag: "not-a-flag" } }));
    expect(bad.status).toBe(400);

    const rotate = await organizerAction(
      makeRequest("/api/organizer", { method: "POST", cookie, body: { action: "set_flag", flag: "CSEC-ASTU{rotated_flag}" } }),
    );
    expect(rotate.status).toBe(200);
    expect((await prisma.member.findUnique({ where: { id: "005" } }))?.secret).toBe("CSEC-ASTU{rotated_flag}");
    const ok = await submit(makeRequest("/api/challenge/submit", { method: "POST", cookie: participant, body: { flag: "CSEC-ASTU{rotated_flag}" } }));
    expect((await ok.json()).correct).toBe(true);

    const solvedStats = await (await dashboard(makeRequest("/api/organizer", { cookie }))).json();
    expect(solvedStats.stats.solved).toBe(1);

    const reset = await organizerAction(makeRequest("/api/organizer", { method: "POST", cookie, body: { action: "reset_all" } }));
    expect(reset.status).toBe(200);
    expect(await prisma.participant.count()).toBe(0);
  });
});
