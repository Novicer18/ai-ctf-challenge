import { beforeEach, describe, expect, it } from "vitest";
import { POST as submit } from "@/app/api/challenge/submit/route";
import { GET as status } from "@/app/api/challenge/status/route";
import { GET as getSession } from "@/app/api/session/route";
import { cookiesFrom, makeRequest, resetState, TEST_FLAG } from "../helpers";

beforeEach(resetState);

async function newSession() {
  return cookiesFrom(await getSession(makeRequest("/api/session")));
}
const submitReq = (cookie: string, flag: string) => makeRequest("/api/challenge/submit", { method: "POST", cookie, body: { flag } });

describe("flag submission", () => {
  it("9. succeeds with the correct flag and records completion", async () => {
    const cookie = await newSession();
    const res = await submit(submitReq(cookie, TEST_FLAG));
    const data = await res.json();
    expect(data.correct).toBe(true);
    expect(data.title).toBe("ACCESS GRANTED!");
    expect(data.message).toMatch(/^Congratulations, Cyber Explorer!/);
    expect(data.status.solved).toBe(true);
    expect(data.status.solvedAt).toBeTruthy();
    expect(data.status.attempts).toBe(1);
  });

  it("10. fails with an incorrect flag and never leaks the real one", async () => {
    const cookie = await newSession();
    const res = await submit(submitReq(cookie, "CSEC-ASTU{wrong}"));
    const text = await res.text();
    const data = JSON.parse(text);
    expect(data.correct).toBe(false);
    expect(data.status).toMatchObject({ solved: false, attempts: 1 });
    expect(text).not.toContain(TEST_FLAG);
  });

  it("11. rate-limits repeated submissions", async () => {
    const cookie = await newSession();
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) codes.push((await submit(submitReq(cookie, `CSEC-ASTU{guess${i}}`))).status);
    expect(codes.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(codes[5]).toBe(429);
  });

  it("12. completion status is per participant", async () => {
    const solver = await newSession();
    const other = await newSession();
    await submit(submitReq(solver, TEST_FLAG));
    const s1 = await (await status(makeRequest("/api/challenge/status", { cookie: solver }))).json();
    const s2 = await (await status(makeRequest("/api/challenge/status", { cookie: other }))).json();
    expect(s1.status.solved).toBe(true);
    expect(s2.status.solved).toBe(false);
  });

  it("rejects cross-origin submissions", async () => {
    const cookie = await newSession();
    const res = await submit(
      makeRequest("/api/challenge/submit", { method: "POST", cookie, body: { flag: TEST_FLAG }, headers: { origin: "https://evil.example" } }),
    );
    expect(res.status).toBe(403);
  });
});
