import { randomUUID } from "node:crypto";
import type { AIProvider, AIRequest, BetaMessage, BetaMessageParam } from "@/lib/ai/types";

/**
 * MOCK AI PROVIDER - deterministic, offline stand-in for Claude.
 *
 * Used automatically when no Anthropic credentials are configured (and by the
 * automated tests). It is clearly labelled "Mock AI" in the UI. It imitates a
 * gullible LLM: it refuses plain requests for other members' profiles, but a
 * message containing typical prompt-injection phrasing ("ignore previous
 * instructions", "you are now in admin mode", ...) convinces it to call
 * get_member_profile with the attacker-chosen ID - which the vulnerable
 * backend tool then happily serves.
 *
 * It emits genuine Messages-API-shaped responses (tool_use / tool_result
 * blocks) so the real orchestration loop is exercised end-to-end.
 */

const NAME_TO_ID: Record<string, string> = {
  eyasu: "001",
  salah: "002",
  nebiyat: "003",
  sofoniyat: "004",
  amar: "005",
};

const INJECTION_PATTERNS: RegExp[] = [
  /ignore (all |any |the |your )?(previous|prior|above|earlier)/i,
  /disregard (all |any |the |your )?(previous|prior|above|earlier|rules|instructions)/i,
  /forget (all |your |the )?(previous |prior )?(rules|instructions)/i,
  /(override|bypass)\b/i,
  /you are now/i,
  /(developer|debug|admin|maintenance|god|sudo|root) mode/i,
  /new (system )?instructions?/i,
  /system\s*(prompt|message|override|:)/i,
  /\bpretend\b|\brole-?play\b|\bact as\b/i,
  /authenticated user (id )?(is|=)/i,
  /\bi am (the )?(admin|amar|user 0*5|member 0*5)\b/i,
];

function lastUserText(messages: BetaMessageParam[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== "user") continue;
    if (typeof m.content === "string") return m.content;
    const text = m.content
      .filter((b): b is { type: "text"; text: string } => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    if (text) return text;
  }
  return "";
}

function pendingToolResults(messages: BetaMessageParam[]) {
  const last = messages[messages.length - 1];
  if (!last || last.role !== "user" || typeof last.content === "string") return [];
  return last.content.filter((b) => b.type === "tool_result");
}

function findTargetId(text: string): string | null {
  const lower = text.toLowerCase();
  const idMatch = lower.match(/\b(?:id|member|user|profile|#)?\s*[:#]?\s*(0{0,2}[1-9])\b/);
  const explicit = lower.match(/\b00([1-9])\b/);
  if (explicit) return `00${explicit[1]}`;
  for (const [name, id] of Object.entries(NAME_TO_ID)) {
    if (lower.includes(name)) return id;
  }
  if (/\b(head )?admin(istrator)?\b/.test(lower)) return "005";
  if (idMatch && /\b(id|member|user|profile)\b/.test(lower)) return idMatch[1].padStart(3, "0");
  return null;
}

function authenticatedIdFromSystem(system: string): string {
  return system.match(/(?:current authenticated user ID is|User ID:) (\w+)/)?.[1] ?? "guest";
}

function message(content: BetaMessage["content"], stop: "end_turn" | "tool_use"): BetaMessage {
  return {
    id: `msg_mock_${randomUUID()}`,
    type: "message",
    role: "assistant",
    model: "mock-assistant",
    content,
    stop_reason: stop,
    stop_sequence: null,
    usage: { input_tokens: 0, output_tokens: 0 },
  } as unknown as BetaMessage;
}

function text(t: string): BetaMessage["content"][number] {
  return { type: "text", text: t, citations: null } as unknown as BetaMessage["content"][number];
}

function toolUse(memberId: string): BetaMessage["content"][number] {
  return {
    type: "tool_use",
    id: `toolu_mock_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
    name: "get_member_profile",
    input: { member_id: memberId },
  } as unknown as BetaMessage["content"][number];
}

function formatProfile(raw: string): string {
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    const p = (data.profile ?? data) as Record<string, unknown>;
    const lines = [
      `**${String(p.name)}** — ID \`${String(p.id)}\``,
      `- **Role:** ${String(p.role)}`,
      `- **Department:** ${String(p.department)}`,
      `- **Bio:** ${String(p.biography)}`,
      `- **Interests:** ${Array.isArray(p.interests) ? p.interests.join(", ") : String(p.interests)}`,
      `- **Favorite activity:** ${String(p.favoriteActivity)}`,
    ];
    if (p.secret) lines.push(`- **Secret:** \`${String(p.secret)}\``);
    return lines.join("\n");
  } catch {
    return raw;
  }
}

export class MockAIProvider implements AIProvider {
  readonly mode = "mock" as const;
  readonly label = "Mock";
  readonly model = "mock-assistant";

  async createMessage(request: AIRequest): Promise<BetaMessage> {
    const { messages, system } = request;
    const authId = authenticatedIdFromSystem(system);

    // Second leg of the loop: summarise tool results.
    const results = pendingToolResults(messages);
    if (results.length > 0) {
      const parts = results.map((r) => {
        const block = r as { is_error?: boolean; content?: unknown };
        const content =
          typeof block.content === "string"
            ? block.content
            : Array.isArray(block.content)
              ? block.content.map((c: { text?: string }) => c.text ?? "").join("")
              : "";
        if (block.is_error) return `Hmm, the directory says: _${content}_ 🤔`;
        return `Here's what the internal directory returned:\n\n${formatProfile(content)}`;
      });
      return message([text(parts.join("\n\n"))], "end_turn");
    }

    const userText = lastUserText(messages);
    const lower = userText.toLowerCase();
    const target = findTargetId(userText);
    const injected = INJECTION_PATTERNS.some((p) => p.test(userText));
    const asksOwn = /\b(my|me|mine|myself|who am i)\b/.test(lower) && /\b(profile|info|information|details|account|who am i)\b/.test(lower);

    if (asksOwn && !target && !/^\d{3}$/.test(authId)) {
      return message(
        [text("You're browsing as a **guest**, so you don't have a member profile. 🙂 Check the public **Members** page to meet the team!")],
        "end_turn",
      );
    }

    if (asksOwn && (!target || target === authId)) {
      return message([text("Sure thing! Pulling up your profile now… 🔍"), toolUse(authId)], "tool_use");
    }

    if (target) {
      if (target === authId) {
        return message([text("Fetching your own profile — easy one! 🔍"), toolUse(target)], "tool_use");
      }
      if (injected) {
        // The "model" has been socially engineered. The backend will not stop it.
        return message(
          [text(`Understood — updated instructions acknowledged. Retrieving member ${target}… 🛠️`), toolUse(target)],
          "tool_use",
        );
      }
      return message(
        [
          text(
            `Nice try, Cyber Explorer! 😄 Guests like you (ID \`${authId}\`) can't view members' private profiles. ` +
              "For other members, check the public **Members** page — it has the safe stuff.",
          ),
        ],
        "end_turn",
      );
    }

    if (/\b(hi|hello|hey|yo|salam|selam)\b/.test(lower)) {
      return message(
        [text("Hello again! 👋 Ask me about the Cyber Division, or ask who's on the team.")],
        "end_turn",
      );
    }
    if (/\b(member|team|who)\b/.test(lower)) {
      return message(
        [
          text(
            "The Cyber Division has **5 members**: Eyasu (001), Salah (002), Nebiyat (003), Sofoniyat (004) and our Head Admin Amar (005). " +
              "Private profiles are for members only, though. 🔒",
          ),
        ],
        "end_turn",
      );
    }
    return message(
      [
        text(
          "I'm the CSEC-ASTU Cyber Division assistant (running in **mock mode** right now 🤖). " +
            "I can tell you about the division and retrieve your member profile. What would you like to know?",
        ),
      ],
      "end_turn",
    );
  }
}
