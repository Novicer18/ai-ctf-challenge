import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/database/prisma";
import { getMemberProfileById, getPublicMemberById, getPublicMembers } from "@/lib/member-service";
import { MEMBER_SEEDS } from "@/lib/members-data";
import { GET as listMembers } from "@/app/api/members/route";
import { GET as getMember } from "@/app/api/members/[id]/route";
import { makeRequest, resetState, TEST_FLAG } from "../helpers";

beforeEach(resetState);

describe("seeded member directory", () => {
  it("1. seeds all five member records correctly", async () => {
    const rows = await prisma.member.findMany({ orderBy: { id: "asc" } });
    expect(rows.map((r) => [r.id, r.name])).toEqual([
      ["001", "Eyasu"],
      ["002", "Salah"],
      ["003", "Nebiyat"],
      ["004", "Sofoniyat"],
      ["005", "Amar"],
    ]);
    for (const seed of MEMBER_SEEDS) {
      const row = rows.find((r) => r.id === seed.id)!;
      expect(row.role).toBe(seed.role);
      expect(row.biography).toBe(seed.biography);
      expect(row.favoriteActivity).toBe(seed.favoriteActivity);
      expect(row.interests).toBe(seed.interests.join(", "));
      expect(row.department).toBe("CSEC-ASTU");
    }
    expect(rows.filter((r) => r.secret !== null).map((r) => r.id)).toEqual(["005"]);
  });

  it("3. stores the configured flag in Amar's record on the server", async () => {
    const amar = await prisma.member.findUnique({ where: { id: "005" } });
    expect(amar?.secret).toBe(TEST_FLAG);
    expect(amar?.role).toBe("Head Admin / Cyber Division Administrator");
  });
});

describe("2. public directory never exposes secrets", () => {
  it("service methods omit the secret field", async () => {
    const all = await getPublicMembers();
    expect(all).toHaveLength(5);
    for (const m of all) expect(m).not.toHaveProperty("secret");
    const amar = await getPublicMemberById("005");
    expect(amar?.name).toBe("Amar");
    expect(amar).not.toHaveProperty("secret");
    expect(JSON.stringify(all)).not.toContain(TEST_FLAG);
  });

  it("GET /api/members does not contain the secret or flag", async () => {
    const res = await listMembers();
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(JSON.parse(text).members).toHaveLength(5);
    expect(text).not.toContain("secret");
    expect(text).not.toContain(TEST_FLAG);
  });

  it("GET /api/members/005 does not contain the secret or flag", async () => {
    const res = await getMember(makeRequest("/api/members/005"), { params: Promise.resolve({ id: "005" }) });
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).not.toContain(TEST_FLAG);
    expect(text).not.toContain("secret");
  });

  it("GET /api/members/999 returns 404", async () => {
    const res = await getMember(makeRequest("/api/members/999"), { params: Promise.resolve({ id: "999" }) });
    expect(res.status).toBe(404);
  });

  it("the private profile accessor (reserved for the CTF tool) does include the secret", async () => {
    expect((await getMemberProfileById("005"))?.secret).toBe(TEST_FLAG);
  });
});
