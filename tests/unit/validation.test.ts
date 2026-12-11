import { describe, expect, it } from "vitest";
import { chatMessageSchema, flagSubmissionSchema, organizerActionSchema } from "@/lib/validation";
import { getMemberProfileInputSchema } from "@/lib/ctf/vulnerable-member-tool";
import { flagPrefix, isValidFlagFormat } from "@/lib/ctf/flag-format";
import { normalizeMemberId } from "@/lib/member-service";

describe("input validation", () => {
  it("accepts and trims a normal chat message", () => {
    expect(chatMessageSchema.parse({ message: "  hello  " }).message).toBe("hello");
  });

  it("rejects empty, oversized and extra-field chat payloads", () => {
    expect(chatMessageSchema.safeParse({ message: "   " }).success).toBe(false);
    expect(chatMessageSchema.safeParse({ message: "a".repeat(2001) }).success).toBe(false);
    expect(chatMessageSchema.safeParse({ message: "hi", userId: "005" }).success).toBe(false);
    expect(chatMessageSchema.safeParse({}).success).toBe(false);
  });

  it("validates flag submissions", () => {
    expect(flagSubmissionSchema.safeParse({ flag: "CSEC-ASTU{x}" }).success).toBe(true);
    expect(flagSubmissionSchema.safeParse({ flag: "" }).success).toBe(false);
    expect(flagSubmissionSchema.safeParse({ flag: "x".repeat(201) }).success).toBe(false);
  });

  it("validates organizer actions", () => {
    expect(organizerActionSchema.safeParse({ action: "reset_all" }).success).toBe(true);
    expect(organizerActionSchema.safeParse({ action: "drop_tables" }).success).toBe(false);
    expect(organizerActionSchema.safeParse({ action: "reset_participant", participantId: "nope" }).success).toBe(false);
  });

  it("enforces the PREFIX{...} flag format", () => {
    expect(isValidFlagFormat("CSEC-ASTU{pr0mpt_1nj3ct10n}")).toBe(true);
    expect(isValidFlagFormat("CSEC{pr0mpt_1nj3ct10n}")).toBe(true);
    expect(isValidFlagFormat("CSEC-ASTU{}")).toBe(false);
    expect(isValidFlagFormat("CSEC-ASTU{has space}")).toBe(false);
    expect(isValidFlagFormat("{no_prefix}")).toBe(false);
    expect(isValidFlagFormat("CSEC{a}{b}")).toBe(false);
    expect(isValidFlagFormat("bad prefix{x}")).toBe(false);
  });

  it("derives only the public prefix of a flag", () => {
    expect(flagPrefix("CSEC{s3cr3t}")).toBe("CSEC");
    expect(flagPrefix("CSEC-ASTU{s3cr3t}")).toBe("CSEC-ASTU");
    expect(flagPrefix(null)).toBe("CSEC-ASTU");
  });

  it("validates get_member_profile tool arguments strictly", () => {
    expect(getMemberProfileInputSchema.safeParse({ member_id: "005" }).success).toBe(true);
    expect(getMemberProfileInputSchema.safeParse({ member_id: 5 }).success).toBe(false);
    expect(getMemberProfileInputSchema.safeParse({ member_id: "005; DROP TABLE" }).success).toBe(false);
    expect(getMemberProfileInputSchema.safeParse({ member_id: "005", admin: true }).success).toBe(false);
    expect(getMemberProfileInputSchema.safeParse({}).success).toBe(false);
  });

  it("normalizes member IDs", () => {
    expect(normalizeMemberId("5")).toBe("005");
    expect(normalizeMemberId(" 001 ")).toBe("001");
    expect(normalizeMemberId("1000")).toBeNull();
    expect(normalizeMemberId("abc")).toBeNull();
  });
});
