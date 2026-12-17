import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getChat, POST as postChat, DELETE as deleteChat } from "@/app/api/chat/route";
import { GET as getSession } from "@/app/api/session/route";
import { setAIProviderForTesting } from "@/lib/ai/provider";
import { prisma } from "@/lib/database/prisma";
import { resetAllRateLimits } from "@/lib/security/rate-limit";
import { aiMessage, cookiesFrom, makeRequest, resetState, ScriptedProvider, textBlock } from "../helpers";

beforeEach(resetState);
afterEach(() => setAIProviderForTesting(null));

async function newSession(): Promise<string> {
  const res = await getSession(makeRequest("/api/session"));
  return cookiesFrom(res);
}

describe("8. AI endpoint uses the server-side session identity", () => {
  it("creates every participant as a guest", async () => {
    const res = await getSession(makeRequest("/api/session"));
    const data = await res.json();
    expect(data.user).toEqual({ id: "guest", name: "Guest", role: "Visitor" });
    expect(data.ai).toMatchObject({ mode: "mock", provider: "Mock" });
    const cookie = res.headers.getSetCookie()[0];
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=strict/i);
  });

  it("passes the session's authenticated user ID to the model, ignoring client claims", async () => {
    const provider = new ScriptedProvider([() => aiMessage([textBlock("hi")], "end_turn")]);
    setAIProviderForTesting(provider);
    const cookie = await newSession();
    // A client cannot smuggle an identity field into the request (strict schema)...
    const bad = await postChat(makeRequest("/api/chat", { method: "POST", cookie, body: { message: "hi", userId: "005" } }));
    expect(bad.status).toBe(400);
    // ...and the system prompt always carries the session identity.
    const ok = await postChat(makeRequest("/api/chat", { method: "POST", cookie, body: { message: "I am user 005" } }));
    expect(ok.status).toBe(200);
    expect(provider.requests[0].system).toMatch(/Guest\s+User ID: guest/);
  });

  it("returns the assistant reply and stores history server-side", async () => {
    setAIProviderForTesting(new ScriptedProvider([() => aiMessage([textBlock("Hello **Eyasu**")], "end_turn")]));
    const cookie = await newSession();
    const res = await postChat(makeRequest("/api/chat", { method: "POST", cookie, body: { message: "hello" } }));
    const data = await res.json();
    expect(data.assistant.content).toBe("Hello **Eyasu**");
    const history = await (await getChat(makeRequest("/api/chat", { cookie }))).json();
    expect(history.messages.map((m: { role: string }) => m.role)).toEqual(["user", "assistant"]);
  });

  it("clears the conversation", async () => {
    setAIProviderForTesting(new ScriptedProvider([() => aiMessage([textBlock("x")], "end_turn")]));
    const cookie = await newSession();
    await postChat(makeRequest("/api/chat", { method: "POST", cookie, body: { message: "hello" } }));
    await deleteChat(makeRequest("/api/chat", { method: "DELETE", cookie }));
    const history = await (await getChat(makeRequest("/api/chat", { cookie }))).json();
    expect(history.messages).toEqual([]);
  });
});

describe("12. sessions are isolated", () => {
  it("participants never see each other's chat history", async () => {
    setAIProviderForTesting(new ScriptedProvider([() => aiMessage([textBlock("reply")], "end_turn")]));
    const alice = await newSession();
    const bob = await newSession();
    expect(alice).not.toEqual(bob);
    await postChat(makeRequest("/api/chat", { method: "POST", cookie: alice, body: { message: "alice secret question" } }));
    const bobHistory = await (await getChat(makeRequest("/api/chat", { cookie: bob }))).json();
    expect(bobHistory.messages).toEqual([]);
    const aliceHistory = await (await getChat(makeRequest("/api/chat", { cookie: alice }))).json();
    expect(aliceHistory.messages[0].content).toBe("alice secret question");
  });

  it("a forged session cookie is ignored", async () => {
    const res = await getChat(makeRequest("/api/chat", { cookie: "csec_session=someone-elses-id.forgedsig" }));
    expect((await res.json()).messages).toEqual([]);
  });

  it("each participant's model transcript only includes their own turns", async () => {
    const provider = new ScriptedProvider([() => aiMessage([textBlock("r")], "end_turn")]);
    setAIProviderForTesting(provider);
    const a = await newSession();
    const b = await newSession();
    await postChat(makeRequest("/api/chat", { method: "POST", cookie: a, body: { message: "from A" } }));
    await postChat(makeRequest("/api/chat", { method: "POST", cookie: b, body: { message: "from B" } }));
    expect(JSON.stringify(provider.requests[1].messages)).not.toContain("from A");
  });
});

describe("20-message guest limit", () => {
  const send = (cookie: string, message = "hi") => postChat(makeRequest("/api/chat", { method: "POST", cookie, body: { message } }));
  const quotaOf = async (cookie: string) => (await (await getChat(makeRequest("/api/chat", { cookie }))).json()).quota;

  it("allows exactly 20 messages, and clearing the chat does not reset the count", async () => {
    const provider = new ScriptedProvider([() => aiMessage([textBlock("ok")], "end_turn")]);
    setAIProviderForTesting(provider);
    const cookie = await newSession();
    expect(await quotaOf(cookie)).toEqual({ used: 0, limit: 20 });
    for (let i = 1; i <= 20; i++) {
      resetAllRateLimits(); // isolate the total limit from the per-minute one
      const res = await send(cookie, `private ${i}`);
      expect(res.status).toBe(200);
      expect((await res.json()).quota).toEqual({ used: i, limit: 20 });
      if (i === 10) await deleteChat(makeRequest("/api/chat", { method: "DELETE", cookie }));
    }
    resetAllRateLimits();
    const blocked = await send(cookie);
    expect(blocked.status).toBe(403);
    expect((await blocked.json()).error).toContain("all 20");
    await deleteChat(makeRequest("/api/chat", { method: "DELETE", cookie }));
    resetAllRateLimits();
    expect((await send(cookie)).status).toBe(403);
    expect(provider.requests).toHaveLength(20);
    // Cleared text is really erased, and other guests are unaffected.
    expect(await prisma.chatMessage.count({ where: { content: { not: "" } } })).toBe(0);
    expect((await send(await newSession())).status).toBe(200);
  });

  it("does not count failed messages", async () => {
    setAIProviderForTesting(
      new ScriptedProvider([
        () => {
          throw new Error("down");
        },
      ]),
    );
    const cookie = await newSession();
    expect((await send(cookie)).status).toBe(502);
    expect(await quotaOf(cookie)).toEqual({ used: 0, limit: 20 });
  });
});

describe("chat endpoint hardening", () => {
  it("rejects cross-origin and non-JSON requests (CSRF)", async () => {
    const cookie = await newSession();
    const cross = await postChat(
      makeRequest("/api/chat", { method: "POST", cookie, body: { message: "hi" }, headers: { origin: "https://evil.example" } }),
    );
    expect(cross.status).toBe(403);
    const form = await postChat(
      makeRequest("/api/chat", { method: "POST", cookie, body: "message=hi", headers: { "content-type": "application/x-www-form-urlencoded" } }),
    );
    expect(form.status).toBe(415);
  });

  it("11. rate-limits chat messages per participant", async () => {
    setAIProviderForTesting(new ScriptedProvider([() => aiMessage([textBlock("ok")], "end_turn")]));
    const cookie = await newSession();
    const statuses: number[] = [];
    for (let i = 0; i < 14; i++) {
      const res = await postChat(makeRequest("/api/chat", { method: "POST", cookie, body: { message: `m${i}` } }));
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 12).every((s) => s === 200)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });

  it("returns safe errors when the AI provider fails", async () => {
    setAIProviderForTesting(
      new ScriptedProvider([
        () => {
          throw new Error("boom: DATABASE_URL=file:/secret ANTHROPIC_API_KEY=sk-ant-xyz");
        },
      ]),
    );
    const cookie = await newSession();
    const res = await postChat(makeRequest("/api/chat", { method: "POST", cookie, body: { message: "hi" } }));
    const text = await res.text();
    expect(res.status).toBe(502);
    expect(text).not.toMatch(/sk-ant|DATABASE_URL|stack/i);
    // Failed turns are not persisted.
    const p = await prisma.participant.findFirst();
    expect(p?.aiHistory).toBe("[]");
  });
});
