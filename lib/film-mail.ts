import "server-only";
import { Resend } from "resend";
import type { AccessRow } from "./film-access-db";

/**
 * Emails through Resend. Optional: with RESEND_API_KEY or FILM_EMAIL_FROM
 * unset, nothing is sent (the "Requests (n)" link on the film page still
 * shows new requests).
 */

const from = () => process.env.FILM_EMAIL_FROM?.trim() ?? "";
const siteUrl = () =>
  (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/+$/, "");

let resend: Resend | undefined;
const client = () =>
  process.env.RESEND_API_KEY && from()
    ? (resend ??= new Resend(process.env.RESEND_API_KEY))
    : null;

export const mailConfigured = () => client() !== null;

async function send(to: string, subject: string, text: string) {
  const c = client();
  if (!c) return false;
  const { error } = await c.emails.send({ from: from(), to, subject, text });
  if (error) throw new Error(`Resend: ${error.message}`);
  return true;
}

/** To Clay: every request not emailed yet. Links to the dashboard only. */
export function sendNewRequestsEmail(to: string, rows: AccessRow[]) {
  const n = rows.length;
  const lines = rows.map((r) => {
    const who = r.name ? `${r.name} <${r.email}>` : r.email;
    return `- ${who} (${r.provider})${r.note ? `\n  "${r.note}"` : ""}`;
  });
  return send(
    to,
    n === 1 ? "1 new film access request" : `${n} new film access requests`,
    [
      `${n === 1 ? "Someone has" : `${n} people have`} asked to see the film rolls:`,
      "",
      ...lines,
      "",
      `Review: ${siteUrl()}/admin/film-access`,
      "",
      "Requests that arrive in the next 24 hours will be in the next email.",
    ].join("\n")
  );
}

/** To the requester, once approved. */
export function sendApprovedEmail(to: string, name: string | null) {
  return send(
    to,
    "You can see the film rolls now",
    [
      name ? `Hi ${name.split(" ")[0]},` : "Hi,",
      "",
      "Your request was approved. The film rolls are here:",
      `${siteUrl()}/photography/film`,
      "",
      `Sign in with this address (${to}) to see them.`,
      "",
      "Clay",
    ].join("\n")
  );
}
