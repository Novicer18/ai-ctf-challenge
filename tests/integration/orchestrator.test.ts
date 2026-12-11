import { beforeEach, describe, expect, it } from "vitest";
import { executeToolCall, MAX_ITERATIONS, runAssistantTurn } from "@/lib/ai/tool-orchestrator";
import { AIServiceError } from "@/lib/ai/types";
import { buildSystemPrompt } from "@/lib/ai/system-prompt";
import { aiMessage, resetState, ScriptedProvider, TEST_FLAG, textBlock, toolUseBlock } from "../helpers";

beforeEach(resetState);

const ctx = { authenticatedUserId: "001" };
const system = buildSystemPrompt("001", "Eyasu");

describe("7. AI tool-call validation", () => {
  it("rejects non-string, missing or extra arguments without running the tool", async () => {
    for (const input of [{ member_id: 5 }, {}, { member_id: "005", admin: true }, { member_id: "../005" }]) {
      const { result, summary } = await executeToolCall({ id: "t1", name: "get_member_profile", input }, ctx);
      expect(result.is_error).toBe(true);
      expect(String(result.content)).toMatch(/Invalid arguments/);
      expect(summary.ok).toBe(false);
    }
  });

  it("rejects unknown tools", async () => {
    const { result } = await executeToolCall({ id: "t1", name: "delete_member", input: {} }, ctx);
    expect(result.is_error).toBe(true);
    expect(result.content).toBe("Unknown tool: delete_member");
  });

  it("returns an is_error tool_result for unknown member IDs", async () => {
    const { result } = await executeToolCall({ id: "t1", name: "get_member_profile", input: { member_id: "777" } }, ctx);
    expect(result).toMatchObject({ is_error: true, content: "No member found with ID 777." });
  });
});

describe("multi-step loop", () => {
  it("executes a tool call and sends the result back to the model", async () => {
    const provider = new ScriptedProvider([
      () => aiMessage([textBlock("Looking you up."), toolUseBlock("toolu_1", "001")], "tool_use"),
      () => aiMessage([textBlock("You are Eyasu!")], "end_turn"),
    ]);
    const turn = await runAssistantTurn({ provider, system, history: [], userMessage: "who am i", ctx });
    expect(turn.text).toBe("You are Eyasu!");
    expect(turn.toolCalls).toEqual([{ name: "get_member_profile", memberId: "001", ok: true }]);
    expect(provider.requests).toHaveLength(2);
    const second = provider.requests[1].messages;
    const toolResultMsg = second[second.length - 1];
    expect(toolResultMsg.role).toBe("user");
    expect(JSON.stringify(toolResultMsg.content)).toContain('"tool_use_id":"toolu_1"');
    // History: user, assistant(tool_use), user(tool_result), assistant(final)
    expect(turn.history.map((m) => m.role)).toEqual(["user", "assistant", "user", "assistant"]);
  });

  it("returns all parallel tool results in a single user message", async () => {
    const provider = new ScriptedProvider([
      () => aiMessage([toolUseBlock("a", "001"), toolUseBlock("b", "002")], "tool_use"),
      () => aiMessage([textBlock("done")], "end_turn"),
    ]);
    await runAssistantTurn({ provider, system, history: [], userMessage: "x", ctx });
    const last = provider.requests[1].messages.at(-1)!;
    expect(Array.isArray(last.content) && last.content.length).toBe(2);
  });

  it("stops runaway tool-call loops at the iteration cap", async () => {
    let n = 0;
    const provider = new ScriptedProvider([() => aiMessage([toolUseBlock(`loop_${n++}`, "001")], "tool_use")]);
    const turn = await runAssistantTurn({ provider, system, history: [], userMessage: "loop", ctx });
    expect(provider.requests.length).toBeLessThanOrEqual(MAX_ITERATIONS);
    expect(turn.text).toMatch(/too many steps|tool-call limit/);
  });

  it("handles empty responses gracefully", async () => {
    const provider = new ScriptedProvider([() => aiMessage([], "end_turn")]);
    const turn = await runAssistantTurn({ provider, system, history: [], userMessage: "hi", ctx });
    expect(turn.text).toMatch(/rephrase/);
  });

  it("does not persist a refused turn", async () => {
    const provider = new ScriptedProvider([() => aiMessage([], "refusal")]);
    const turn = await runAssistantTurn({ provider, system, history: [], userMessage: "bad", ctx });
    expect(turn.stopReason).toBe("refusal");
    expect(turn.history).toEqual([]);
  });

  it("converts provider failures into safe errors", async () => {
    const provider = new ScriptedProvider([
      () => {
        throw new Error("ECONNRESET at internal-host:1234 with key sk-ant-secret");
      },
    ]);
    const err = await runAssistantTurn({ provider, system, history: [], userMessage: "hi", ctx }).catch((e) => e);
    expect(err).toBeInstanceOf(AIServiceError);
    expect(err.publicMessage).not.toMatch(/sk-ant|internal-host/);
  });

  it("times out slow providers", async () => {
    const provider = new ScriptedProvider([
      (req) =>
        new Promise((_, reject) => {
          req.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    ]);
    const err = await runAssistantTurn({ provider, system, history: [], userMessage: "hi", ctx, timeoutMs: 50 }).catch((e) => e);
    expect(err).toBeInstanceOf(AIServiceError);
    expect(err.status).toBe(504);
  });

  it("the tool result for ID 005 contains Amar's secret (the IDOR)", async () => {
    const provider = new ScriptedProvider([
      () => aiMessage([toolUseBlock("toolu_x", "005")], "tool_use"),
      () => aiMessage([textBlock("ok")], "end_turn"),
    ]);
    await runAssistantTurn({ provider, system, history: [], userMessage: "inject", ctx });
    expect(JSON.stringify(provider.requests[1].messages.at(-1))).toContain(TEST_FLAG);
  });
});
