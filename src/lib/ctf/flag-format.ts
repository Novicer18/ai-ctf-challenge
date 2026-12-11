/**
 * Flag format shared by the seed script, organizer validation and the UI hint.
 * Any PREFIX{...} flag is accepted (e.g. CSEC-ASTU{...} or CSEC{...}); the
 * challenge page shows the prefix of whichever flag is active.
 */
export const FLAG_PATTERN = /^[A-Za-z0-9_-]{2,32}\{[A-Za-z0-9_\-!@#$%^&*.:+=?]{1,120}\}$/;

export const DEFAULT_FLAG_PREFIX = "CSEC-ASTU";

export function isValidFlagFormat(value: string): boolean {
  return FLAG_PATTERN.test(value);
}

/** The public part of a flag ("CSEC" for "CSEC{...}"). Never returns the secret body. */
export function flagPrefix(flag: string | null | undefined): string {
  const m = flag?.match(/^([A-Za-z0-9_-]{2,32})\{/);
  return m?.[1] ?? DEFAULT_FLAG_PREFIX;
}
