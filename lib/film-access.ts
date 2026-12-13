import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { unstable_cache } from "next/cache";
import { authConfigured, getAuth } from "./auth";
import { dbConfigured } from "./db";
import { listApprovedEmails } from "./film-access-db";
import {
  decideAccess,
  guessProvider,
  normalizeEmail,
  parseEmailList,
} from "./film-access-rules";

/**
 * Who may see the film rolls. A verified email gets in when it is:
 *  - FILM_ADMIN_EMAIL (Clay; also the only one who can open
 *    /admin/film-access),
 *  - an approved row in the film_access table, or
 *  - in FILM_ALLOWED_EMAILS, a short emergency list that keeps working when
 *    the database is unset or down. Comma-separated, case-insensitive.
 */

export const FILM_GRANTS_TAG = "film-grants";

export const adminEmail = () =>
  normalizeEmail(process.env.FILM_ADMIN_EMAIL ?? "");

export const envAllowedEmails = () =>
  parseEmailList(process.env.FILM_ALLOWED_EMAILS);

/**
 * The approved emails, cached across requests (the image route runs this
 * for every scan). Every write calls revalidateTag(FILM_GRANTS_TAG).
 */
const cachedApprovedEmails = unstable_cache(
  listApprovedEmails,
  [FILM_GRANTS_TAG],
  { tags: [FILM_GRANTS_TAG] }
);

/** null when the database is unset or unreachable; errors aren't cached. */
async function approvedEmails(): Promise<Set<string> | null> {
  if (!dbConfigured) return null;
  try {
    return new Set(await cachedApprovedEmails());
  } catch (err) {
    console.error("film access: database unavailable", err);
    return null;
  }
}

export type FilmViewer =
  | { status: "signed-out" }
  | { status: "denied"; email: string; name: string }
  | { status: "allowed"; email: string; name: string; admin: boolean };

const getSession = cache(async () => {
  if (!authConfigured) return null;
  return getAuth().api.getSession({ headers: await headers() });
});

/** Runs once per request, however many times a page asks. */
export const getFilmViewer = cache(async (): Promise<FilmViewer> => {
  const session = await getSession();
  if (!session) return { status: "signed-out" };

  const { email, emailVerified, name } = session.user;
  const { allowed, admin } = decideAccess({
    email,
    emailVerified,
    adminEmail: adminEmail(),
    envEmails: envAllowedEmails(),
    approvedEmails: await approvedEmails(),
  });
  return allowed
    ? { status: "allowed", email, name, admin }
    : { status: "denied", email, name };
});

/**
 * The signed-in, verified person who may ask for access, with the details
 * a request stores. Everything comes from the session, never from a form.
 */
export async function getRequester() {
  const session = await getSession();
  if (!session?.user.emailVerified) return null;
  let providerIds: string[] = [];
  try {
    const accounts = await getAuth().api.listUserAccounts({
      headers: await headers(),
    });
    providerIds = accounts.map((a) => a.providerId);
  } catch {
    // Stateless sessions may not list accounts; guess from the email.
  }
  const email = normalizeEmail(session.user.email);
  return {
    email,
    name: session.user.name?.trim() || null,
    provider: guessProvider(providerIds, email),
  };
}

/** Only same-site paths, so ?next= can't send people off-site. */
export const safeNext = (next: unknown, fallback = "/photography/film") =>
  typeof next === "string" && next.startsWith("/") && !next.startsWith("//")
    ? next
    : fallback;

/**
 * Call at the top of every film page (and its generateMetadata). Sends
 * signed-out visitors to /signin and returns the viewer when allowed.
 */
export async function requireFilmAccess(path: string) {
  const viewer = await getFilmViewer();
  if (viewer.status !== "allowed") {
    redirect(`/signin?next=${encodeURIComponent(safeNext(path))}`);
  }
  return viewer;
}

/** The admin page and its actions: anyone else gets a 404. */
export async function requireFilmAdmin() {
  const viewer = await getFilmViewer();
  if (viewer.status !== "allowed" || !viewer.admin) notFound();
  return viewer;
}
