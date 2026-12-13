"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { FILM_GRANTS_TAG, requireFilmAdmin } from "@/lib/film-access";
import {
  addManualGrant,
  deleteClosedRow,
  setStatus,
} from "@/lib/film-access-db";
import { looksLikeEmail, normalizeEmail } from "@/lib/film-access-rules";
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

export async function approve(form: FormData) {
  await adminWrite(form, async (email) => {
    const before = await setStatus(email, "approved", [
      "pending",
      "denied",
      "revoked",
    ]);
    // Tell people who asked; nothing is sent on deny, revoke or manual adds.
    if (before?.requested_at && before.provider !== "manual") {
      after(() =>
        sendApprovedEmail(email, before.name).catch((err) =>
          console.error("film access: approval email failed", err)
        )
      );
    }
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
  await adminWrite(form, addManualGrant);
}
