import "server-only";
import { getSql } from "./db";
import {
  NOTIFY_EVERY_HOURS,
  PENDING_CAP,
  type AccessProvider,
  type AccessStatus,
} from "./film-access-rules";

/** Queries on the film_access table (db/schema.sql). */

export type AccessRow = {
  email: string;
  name: string | null;
  provider: AccessProvider;
  status: AccessStatus;
  note: string | null;
  requested_at: Date | null;
  decided_at: Date | null;
  notified_at: Date | null;
  created_at: Date;
};

/**
 * Advisory lock keys. Each one serializes a check-then-write that would
 * otherwise race: the pending cap, and "at most one email a day".
 */
const LOCK_PENDING_CAP = 7_302_601;
const LOCK_NOTIFY = 7_302_602;

const db = () => {
  const sql = getSql();
  if (!sql) throw new Error("DATABASE_URL is not set");
  return sql;
};

export async function listApprovedEmails(): Promise<string[]> {
  const rows = await db()`
    select email from film_access where status = 'approved'`;
  return rows.map((r) => r.email as string);
}

export async function getAccessRow(email: string): Promise<AccessRow | null> {
  const rows = await db()`select * from film_access where email = ${email}`;
  return (rows[0] as AccessRow | undefined) ?? null;
}

export async function countPending(): Promise<number> {
  const rows = await db()`
    select count(*)::int as n from film_access where status = 'pending'`;
  return rows[0].n as number;
}

/**
 * One transaction holding an advisory lock, so double submits and bursts
 * can't race past the limits: returns "created", "exists" (any row for this
 * email) or "paused" (pending cap reached).
 */
export async function insertRequest(r: {
  email: string;
  name: string | null;
  provider: "google" | "apple";
  note: string | null;
}): Promise<"created" | "exists" | "paused"> {
  const sql = db();
  const [, inserted] = await sql.transaction([
    sql`select pg_advisory_xact_lock(${LOCK_PENDING_CAP})`,
    sql`
      insert into film_access (email, name, provider, status, note, requested_at)
      select ${r.email}, ${r.name}, ${r.provider}, 'pending', ${r.note}, now()
      where (select count(*) from film_access where status = 'pending') < ${PENDING_CAP}
      on conflict (email) do nothing
      returning email`,
  ]);
  if (inserted.length > 0) return "created";
  return (await getAccessRow(r.email)) ? "exists" : "paused";
}

/** Deletes the requester's own row, only while it is still pending. */
export async function cancelOwnRequest(email: string) {
  await db()`
    delete from film_access where email = ${email} and status = 'pending'`;
}

/**
 * Claims every not-yet-emailed pending request for the admin email, unless
 * an email already went out in the last NOTIFY_EVERY_HOURS. The advisory
 * lock means two requests at once can't both claim (and both send).
 */
export async function claimRequestsToNotify(): Promise<AccessRow[]> {
  const sql = db();
  const [, rows] = await sql.transaction([
    sql`select pg_advisory_xact_lock(${LOCK_NOTIFY})`,
    sql`
      update film_access set notified_at = now()
      where status = 'pending' and notified_at is null
        and not exists (
          select 1 from film_access
          where notified_at > now() - make_interval(hours => ${NOTIFY_EVERY_HOURS})
        )
      returning *`,
  ]);
  return (rows as AccessRow[]).sort(
    (a, b) => +(a.requested_at ?? 0) - +(b.requested_at ?? 0)
  );
}

/** Undo a claim when the email couldn't be sent, so the next try lists them. */
export async function unclaimRequests(emails: string[]) {
  if (emails.length === 0) return;
  await db()`
    update film_access set notified_at = null where email = any(${emails})`;
}

// --- Admin -----------------------------------------------------------------

export async function listAllRows(): Promise<AccessRow[]> {
  return (await db()`
    select * from film_access
    order by requested_at asc nulls last, created_at asc`) as AccessRow[];
}

/** Privacy: denied rows go after 12 months. */
export async function deleteOldDenied() {
  await db()`
    delete from film_access
    where status = 'denied' and decided_at < now() - interval '12 months'`;
}

/** Sets a decision; returns the row as it was before, or null if missing. */
export async function setStatus(
  email: string,
  status: "approved" | "denied" | "revoked",
  from: AccessStatus[]
): Promise<AccessRow | null> {
  const sql = db();
  const before = await getAccessRow(email);
  if (!before || !from.includes(before.status)) return null;
  const rows = await sql`
    update film_access
    set status = ${status}, decided_at = now(), updated_at = now()
    where email = ${email} and status = ${before.status}
    returning email`;
  return rows.length > 0 ? before : null;
}

/** Reopen: delete a closed row so the person can ask again. */
export async function deleteClosedRow(email: string) {
  await db()`
    delete from film_access
    where email = ${email} and status in ('denied', 'revoked')`;
}

/**
 * "Add someone": approve an email directly. Returns the row as it was
 * before (null if new), so a pending requester can still be told.
 */
export async function addManualGrant(email: string): Promise<AccessRow | null> {
  const before = await getAccessRow(email);
  await db()`
    insert into film_access (email, provider, status, decided_at)
    values (${email}, 'manual', 'approved', now())
    on conflict (email) do update
      set status = 'approved', decided_at = now(), updated_at = now()`;
  return before;
}
