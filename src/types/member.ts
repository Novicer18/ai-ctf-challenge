/** Harmless directory information - safe to send to any browser. */
export interface PublicMember {
  id: string;
  name: string;
  role: string;
  department: string;
  biography: string;
  interests: string[];
}

/**
 * Full internal profile, including the private `secret` field. Server-only:
 * produced exclusively by getMemberProfileById() for the CTF tool.
 */
export interface MemberProfile extends PublicMember {
  favoriteActivity: string;
  secret: string | null;
}
