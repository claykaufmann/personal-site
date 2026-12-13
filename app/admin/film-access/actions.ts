"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { FILM_GRANTS_TAG, requireFilmAdmin } from "@/lib/film-access";
import {
  addManualGrant,
  deleteClosedRow,
  setStatus,
} from "@/lib/film-access-db";
import type { AccessRow } from "@/lib/film-access-db";
import {
  looksLikeEmail,
  normalizeEmail,
  shouldSendApprovedEmail,
} from "@/lib/film-access-rules";
import { sendApprovedEmail } from "@/lib/film-mail";

/** Every action re-checks the admin, writes one row and clears the cache. */
async function adminWrite(form: FormData, write: (email: string) => Promise<void>) {
  await requireFilmAdmin();
  const raw = form.get("email");
  const email = typeof raw === "string" ? normalizeEmail(raw) : "";
  if (!looksLikeEmail(email)) return;
  await write(email);
  revalidateTag(FILM_GRANTS_TAG);
  revalidatePath("/admin/film-access");
}

/**
 * Tell people who asked, once: on approving a pending or denied request,
 * however it's approved. Nothing is sent on deny, revoke, re-approving a
 * revoked person (they were told the first time) or adding someone new.
 */
function notifyApproved(email: string, before: AccessRow | null) {
  if (!before || !shouldSendApprovedEmail(before)) return;
  after(() =>
    sendApprovedEmail(email, before.name).catch((err) =>
      console.error("film access: approval email failed", err)
    )
  );
}

export async function approve(form: FormData) {
  await adminWrite(form, async (email) => {
    const before = await setStatus(email, "approved", [
      "pending",
      "denied",
      "revoked",
    ]);
    notifyApproved(email, before);
  });
}

export async function deny(form: FormData) {
  await adminWrite(form, async (email) => {
    await setStatus(email, "denied", ["pending"]);
  });
}

export async function revoke(form: FormData) {
  await adminWrite(form, async (email) => {
    await setStatus(email, "revoked", ["approved"]);
  });
}

export async function reopen(form: FormData) {
  await adminWrite(form, deleteClosedRow);
}

export async function addSomeone(form: FormData) {
  await adminWrite(form, async (email) => {
    notifyApproved(email, await addManualGrant(email));
  });
}
