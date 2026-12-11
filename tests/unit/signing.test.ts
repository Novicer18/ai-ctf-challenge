import { describe, expect, it } from "vitest";
import { safeEqual, sign, unsign } from "@/lib/security/signing";

describe("cookie signing", () => {
  it("round-trips a signed value", () => {
    expect(unsign(sign("participant-123", "p"), "p")).toBe("participant-123");
  });

  it("rejects tampered values, wrong purposes and garbage", () => {
    const token = sign("participant-123", "p");
    expect(unsign(token.replace("123", "124"), "p")).toBeNull();
    expect(unsign(token, "organizer")).toBeNull();
    expect(unsign("no-signature", "p")).toBeNull();
    expect(unsign(undefined, "p")).toBeNull();
  });

  it("compares strings in constant time semantics", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
