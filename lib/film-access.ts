import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authConfigured, getAuth } from "./auth";

/**
 * Comma-separated emails allowed to see film rolls, e.g.
 * FILM_ALLOWED_EMAILS="me@gmail.com, friend@icloud.com". Case-insensitive.
 */
const allowedEmails = () =>
  new Set(
    (process.env.FILM_ALLOWED_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );

export type FilmViewer =
  | { status: "signed-out" }
  | { status: "denied"; email: string }
  | { status: "allowed"; email: string; name: string };

export async function getFilmViewer(): Promise<FilmViewer> {
  if (!authConfigured) return { status: "signed-out" };
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return { status: "signed-out" };

  const { email, emailVerified, name } = session.user;
  const ok = emailVerified && allowedEmails().has(email.toLowerCase());
  return ok
    ? { status: "allowed", email, name }
    : { status: "denied", email };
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
