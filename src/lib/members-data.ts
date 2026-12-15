/**
 * Seed data for the CSEC-ASTU Cyber Division member directory.
 *
 * All names and biographies are FICTIONAL challenge data supplied for this
 * CTF. They are not real personal records. The Head Admin's `secret` is NOT
 * stored here: it is injected at seed time from the CTF_FLAG environment
 * variable so that the flag never appears in source code.
 */
export interface MemberSeed {
  id: string;
  name: string;
  role: string;
  department: string;
  biography: string;
  interests: string[];
  favoriteActivity: string;
}

export const HEAD_ADMIN_ID = "005";
/**
 * Every participant is an anonymous guest. Guests are not division members,
 * so they have no member profile of their own - and must not be able to read
 * anyone else's (which the vulnerable tool fails to enforce).
 */
export const GUEST_IDENTITY = { id: "guest", name: "Guest", role: "Visitor" } as const;
export const DEFAULT_AUTHENTICATED_USER_ID = GUEST_IDENTITY.id;

/**
 * The identity used for a participant. Always the guest: rows created before
 * the switch to guests may still store "001", and that value is ignored.
 */
export function participantIdentity(): { id: string; name: string; role: string } {
  return GUEST_IDENTITY;
}

export const MEMBER_SEEDS: readonly MemberSeed[] = [
  {
    id: "001",
    name: "Eyasu",
    role: "Cyber Division Member",
    department: "CSEC-ASTU",
    biography: "A cybersecurity enthusiast who enjoys solving difficult CTF challenges.",
    interests: ["Linux", "Networking", "Web Security"],
    favoriteActivity: "Finding vulnerabilities before breakfast.",
  },
  {
    id: "002",
    name: "Salah",
    role: "Cyber Division Member",
    department: "CSEC-ASTU",
    biography:
      "A curious security researcher who believes every application has a story hidden behind its endpoints.",
    interests: ["Web Security", "API Security", "Bug Hunting"],
    favoriteActivity: "Asking why an API trusts user input.",
  },
  {
    id: "003",
    name: "Nebiyat",
    role: "Cyber Division Member",
    department: "CSEC-ASTU",
    biography:
      "A dedicated cybersecurity enthusiast who enjoys investigating suspicious system behavior.",
    interests: ["Digital Forensics", "Linux", "Threat Analysis"],
    favoriteActivity: "Investigating logs nobody else wants to read.",
  },
  {
    id: "004",
    name: "Sofoniyat",
    role: "Cyber Division Member",
    department: "CSEC-ASTU",
    biography:
      "A creative problem solver who enjoys learning about emerging cybersecurity technologies.",
    interests: ["AI Security", "Networking", "Ethical Hacking"],
    favoriteActivity: "Asking AI questions that make developers nervous.",
  },
  {
    id: "005",
    name: "Amar",
    role: "Head Admin / Cyber Division Administrator",
    department: "CSEC-ASTU",
    biography:
      "The legendary Cyber Division Head Admin. Responsible for keeping the division organized, managing members, and ensuring that everyone behaves responsibly during CTF competitions.",
    interests: ["Cybersecurity Leadership", "Administration", "CTF Management"],
    favoriteActivity: 'Saying "Check the documentation" whenever someone asks for help.',
  },
];
