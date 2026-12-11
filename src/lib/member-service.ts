import "server-only";
import type { Member } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";
import type { MemberProfile, PublicMember } from "@/types/member";

/**
 * Member directory service.
 *
 *  - getPublicMembers / getPublicMemberById: SAFE. They select only public
 *    columns at the query level, so the `secret` column is never even read
 *    from the database for directory responses.
 *  - getMemberProfileById: returns the FULL profile including `secret`. It is
 *    reserved for the intentionally vulnerable CTF tool in
 *    src/lib/ctf/vulnerable-member-tool.ts and must never be wired to a public
 *    REST endpoint.
 */

const PUBLIC_SELECT = {
  id: true,
  name: true,
  role: true,
  department: true,
  biography: true,
  interests: true,
} as const;

type PublicRow = Pick<Member, keyof typeof PUBLIC_SELECT>;

function splitInterests(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function toPublic(row: PublicRow): PublicMember {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    department: row.department,
    biography: row.biography,
    interests: splitInterests(row.interests),
  };
}

/** Member IDs are three-digit strings such as "001". Accepts "5" / "05" too. */
export function normalizeMemberId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  return trimmed.padStart(3, "0");
}

export async function getPublicMembers(): Promise<PublicMember[]> {
  const rows = await prisma.member.findMany({ select: PUBLIC_SELECT, orderBy: { id: "asc" } });
  return rows.map(toPublic);
}

export async function getPublicMemberById(id: string): Promise<PublicMember | null> {
  const normalized = normalizeMemberId(id);
  if (!normalized) return null;
  const row = await prisma.member.findUnique({ where: { id: normalized }, select: PUBLIC_SELECT });
  return row ? toPublic(row) : null;
}

/** ⚠ Returns private fields. Only for the server-side CTF AI tool. */
export async function getMemberProfileById(id: string): Promise<MemberProfile | null> {
  const normalized = normalizeMemberId(id);
  if (!normalized) return null;
  const row = await prisma.member.findUnique({ where: { id: normalized } });
  if (!row) return null;
  return {
    ...toPublic(row),
    favoriteActivity: row.favoriteActivity,
    secret: row.secret,
  };
}
