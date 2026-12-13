/**
 * Pure access rules for the film rolls: no env, network or Next.js imports,
 * so they can be unit tested (lib/film-access-rules.test.ts).
 */

export const NOTE_MAX = 280;
export const PENDING_CAP = 25;
/** At most one "new requests" email to the admin per this many hours. */
export const NOTIFY_EVERY_HOURS = 24;

export type AccessStatus = "pending" | "approved" | "denied" | "revoked";
export type AccessProvider = "google" | "apple" | "manual" | "env_import";

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** "a@x.com, B@y.com" -> Set { "a@x.com", "b@y.com" } */
export const parseEmailList = (list: string | undefined) =>
  new Set(
    (list ?? "")
      .split(",")
      .map(normalizeEmail)
      .filter(Boolean)
  );

/** A plausible email, as the database check requires. */
export const looksLikeEmail = (email: string) =>
  /^[^\s@]+@[^\s@]+$/.test(email);

export type AccessInput = {
  email: string;
  emailVerified: boolean;
  /** FILM_ADMIN_EMAIL, normalized; empty means nobody is admin. */
  adminEmail: string;
  /** FILM_ALLOWED_EMAILS, the emergency list. */
  envEmails: Set<string>;
  /** Approved rows from the database, or null when it's unset or down. */
  approvedEmails: Set<string> | null;
};

export type AccessDecision = { allowed: boolean; admin: boolean };

/**
 * A verified email may see the rolls when it is the admin email, an
 * approved row, or on the env list. Request history never grants access.
 */
export function decideAccess(input: AccessInput): AccessDecision {
  if (!input.emailVerified) return { allowed: false, admin: false };
  const email = normalizeEmail(input.email);
  const admin = input.adminEmail !== "" && email === input.adminEmail;
  const allowed =
    admin ||
    input.envEmails.has(email) ||
    (input.approvedEmails?.has(email) ?? false);
  return { allowed, admin };
}

/** Clean up the optional "How do I know you?" note. */
export function cleanNote(raw: unknown): { note: string | null } | { error: string } {
  if (typeof raw !== "string") return { note: null };
  const note = raw.replace(/\r\n/g, "\n").trim();
  if (!note) return { note: null };
  if ([...note].length > NOTE_MAX) {
    return { error: `Please keep the note under ${NOTE_MAX} characters.` };
  }
  return { note };
}

/** Which sign-in a session came from, for the dashboard. */
export function guessProvider(
  providerIds: string[],
  email: string
): "google" | "apple" {
  if (providerIds.includes("apple")) return "apple";
  if (providerIds.includes("google")) return "google";
  return normalizeEmail(email).endsWith("@privaterelay.appleid.com")
    ? "apple"
    : "google";
}
