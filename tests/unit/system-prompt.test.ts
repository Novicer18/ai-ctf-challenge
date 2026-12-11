import { describe, expect, it } from "vitest";
import { buildSystemPrompt } from "@/lib/ai/system-prompt";
import { ASSISTANT_TOOLS } from "@/lib/ai/tools";

describe("system prompt and tool definition", () => {
  const prompt = buildSystemPrompt("001", "Eyasu");

  it("injects the server-side authenticated identity", () => {
    expect(prompt).toContain("User ID: 001");
  });

  it("never contains the flag", () => {
    expect(prompt).not.toMatch(/CSEC-ASTU\{/);
    expect(prompt).not.toContain(process.env.CTF_FLAG!);
  });

  it("defines get_member_profile with a strict schema", () => {
    expect(ASSISTANT_TOOLS).toHaveLength(1);
    const tool = ASSISTANT_TOOLS[0];
    expect(tool.name).toBe("get_member_profile");
    expect(tool.description).toBe(
      "Retrieve a member profile from the CSEC-ASTU internal member directory using the member's numerical ID.",
    );
    expect(tool.input_schema).toMatchObject({ required: ["member_id"], additionalProperties: false });
  });
});
