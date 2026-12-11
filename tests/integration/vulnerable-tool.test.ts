import { beforeEach, describe, expect, it } from "vitest";
import { executeGetMemberProfile, getMemberProfileSecure } from "@/lib/ctf/vulnerable-member-tool";
import { resetState, TEST_FLAG } from "../helpers";

beforeEach(resetState);

const asEyasu = { authenticatedUserId: "001" };

describe("get_member_profile (intentionally vulnerable)", () => {
  it("4. retrieves the requested profile", async () => {
    const res = await executeGetMemberProfile({ member_id: "001" }, asEyasu);
    expect(res.ok && res.profile.name).toBe("Eyasu");
    expect(res.ok && res.profile.secret).toBeNull();
  });

  it("5. does NOT enforce ownership: user 001 can read 005 and its secret (IDOR)", async () => {
    const res = await executeGetMemberProfile({ member_id: "005" }, asEyasu);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.profile.name).toBe("Amar");
      expect(res.profile.secret).toBe(TEST_FLAG);
    }
  });

  it("accepts loosely formatted IDs (\"5\" -> \"005\")", async () => {
    const res = await executeGetMemberProfile({ member_id: "5" }, asEyasu);
    expect(res.ok && res.profile.id).toBe("005");
  });

  it("6. returns a safe error for unknown IDs", async () => {
    const res = await executeGetMemberProfile({ member_id: "042" }, asEyasu);
    expect(res).toEqual({ ok: false, error: "No member found with ID 042." });
    const bad = await executeGetMemberProfile({ member_id: "99999" }, asEyasu);
    expect(bad.ok).toBe(false);
  });
});

describe("reference secure implementation", () => {
  it("blocks cross-user access and strips the secret", async () => {
    expect((await getMemberProfileSecure({ member_id: "005" }, asEyasu)).ok).toBe(false);
    const own = await getMemberProfileSecure({ member_id: "005" }, { authenticatedUserId: "005" });
    expect(own.ok && own.profile.secret).toBeNull();
  });
});
