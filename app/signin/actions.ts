"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { dbConfigured } from "@/lib/db";
import {
  cancelOwnRequest,
  claimRequestsToNotify,
  insertRequest,
  unclaimRequests,
} from "@/lib/film-access-db";
import { adminEmail, getRequester, safeNext } from "@/lib/film-access";
import { cleanNote } from "@/lib/film-access-rules";
import { sendNewRequestsEmail } from "@/lib/film-mail";

export type RequestState = { error?: string };

const backToSignin = (next: FormDataEntryValue | null) =>
  `/signin?next=${encodeURIComponent(safeNext(next))}`;

const TRY_LATER = "Requests aren't working right now. Please try again later.";

export async function requestAccess(
  _prev: RequestState,
  form: FormData
): Promise<RequestState> {
  const requester = await getRequester();
  if (!requester) return { error: "Please sign in first." };
  if (!dbConfigured) return { error: TRY_LATER };

  const note = cleanNote(form.get("note"));
  if ("error" in note) return note;

  let result: Awaited<ReturnType<typeof insertRequest>>;
  try {
    result = await insertRequest({ ...requester, note: note.note });
  } catch (err) {
    console.error("film access: request failed", err);
    return { error: TRY_LATER };
  }
  if (result === "paused") {
    return { error: "Requests are paused for now. Please try again later." };
  }
  if (result === "created") after(notifyAdmin);
  redirect(backToSignin(form.get("next")));
}

export async function cancelRequest(form: FormData) {
  const requester = await getRequester();
  if (requester && dbConfigured) {
    try {
      await cancelOwnRequest(requester.email);
    } catch (err) {
      console.error("film access: cancel failed", err);
    }
  }
  redirect(backToSignin(form.get("next")));
}

/** At most one email a day; it lists every request not yet emailed. */
async function notifyAdmin() {
  const to = adminEmail();
  if (!to) return;
  try {
    const rows = await claimRequestsToNotify();
    if (rows.length === 0) return;
    const emails = rows.map((r) => r.email);
    const sent = await sendNewRequestsEmail(to, rows).catch((err) => {
      console.error("film access: admin email failed", err);
      return false;
    });
    // Not sent (no Resend, or an error): the next request tries again.
    if (!sent) await unclaimRequests(emails);
  } catch (err) {
    console.error("film access: admin notification failed", err);
  }
}
