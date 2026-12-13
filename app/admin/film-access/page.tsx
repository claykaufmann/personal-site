import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dbConfigured } from "@/lib/db";
import { envAllowedEmails, requireFilmAdmin } from "@/lib/film-access";
import {
  deleteOldDenied,
  listAllRows,
  type AccessRow,
} from "@/lib/film-access-db";
import { mailConfigured } from "@/lib/film-mail";
import { addSomeone, approve, deny, reopen, revoke } from "./actions";

// Per request: the admin check reads the session cookie.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Film access",
  robots: { index: false, follow: false },
};

const PROVIDER_LABEL: Record<AccessRow["provider"], string> = {
  google: "Google",
  apple: "Apple",
  manual: "added by you",
  env_import: "imported from env list",
};

const fmt = (d: Date | null) =>
  d
    ? new Date(d).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";

function RowAction({
  email,
  action,
  label,
  variant = "outline",
}: {
  email: string;
  action: (form: FormData) => Promise<void>;
  label: string;
  variant?: "outline" | "default" | "destructive";
}) {
  return (
    <form action={action}>
      <input type="hidden" name="email" value={email} />
      <Button type="submit" size="sm" variant={variant}>
        {label}
      </Button>
    </form>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-3 text-sm text-muted-foreground">{children}</p>
);

function Who({ row }: { row: AccessRow }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="font-medium break-words">
        {row.name ? `${row.name} · ` : ""}
        <span className="font-normal">{row.email}</span>
      </p>
      <p className="text-sm text-muted-foreground">
        {PROVIDER_LABEL[row.provider]}
        {row.requested_at && ` · asked ${fmt(row.requested_at)}`}
        {row.status !== "pending" && row.decided_at && ` · ${row.status === "approved" ? "since" : row.status} ${fmt(row.decided_at)}`}
      </p>
      {row.note && (
        <p className="mt-1 text-sm whitespace-pre-line break-words">
          &ldquo;{row.note}&rdquo;
        </p>
      )}
    </div>
  );
}

/** The site lowercases text; keep env var names readable. */
const Env = ({ children }: { children: React.ReactNode }) => (
  <code className="normal-case">{children}</code>
);

const rowClass = "flex flex-wrap items-start gap-3 py-4";

/**
 * Hidden admin page: 404 for everyone but FILM_ADMIN_EMAIL, and not linked
 * from the site except the "Requests (n)" link Clay sees on the film page.
 */
export default async function FilmAccessAdminPage() {
  await requireFilmAdmin();

  if (!dbConfigured) {
    return (
      <Page>
        <Empty>
          The database isn&apos;t set up yet (<Env>DATABASE_URL</Env> is empty), so access
          still comes only from <Env>FILM_ALLOWED_EMAILS</Env>.
        </Empty>
      </Page>
    );
  }

  let rows: AccessRow[];
  try {
    await deleteOldDenied();
    rows = await listAllRows();
  } catch (err) {
    console.error("film access: database unavailable", err);
    return (
      <Page>
        <Empty>
          Couldn&apos;t reach the database. <Env>FILM_ALLOWED_EMAILS</Env> and your own
          email still work. Try again in a bit.
        </Empty>
      </Page>
    );
  }

  const env = envAllowedEmails();
  const pending = rows.filter((r) => r.status === "pending");
  const approved = rows
    .filter((r) => r.status === "approved")
    .sort((a, b) => a.email.localeCompare(b.email));
  const closed = rows.filter(
    (r) => r.status === "denied" || r.status === "revoked"
  );
  const envOnly = [...env].filter(
    (e) => !approved.some((r) => r.email === e)
  );

  return (
    <Page>
      {!mailConfigured() && (
        <Empty>
          Email isn&apos;t set up (<Env>RESEND_API_KEY</Env> / <Env>FILM_EMAIL_FROM</Env>), so no
          emails go out. Check back here for new requests.
        </Empty>
      )}

      <Section title={`Pending (${pending.length})`}>
        {pending.length === 0 ? (
          <Empty>No requests waiting.</Empty>
        ) : (
          <ul className="mt-2 divide-y divide-border">
            {pending.map((r) => (
              <li key={r.email} className={rowClass}>
                <Who row={r} />
                <div className="flex gap-2">
                  <RowAction email={r.email} action={approve} label="Approve" variant="default" />
                  <RowAction email={r.email} action={deny} label="Deny" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={`People with access (${approved.length + envOnly.length})`}>
        <form action={addSomeone} className="mt-3 flex gap-2">
          <input
            type="email"
            name="email"
            required
            placeholder="name@example.com"
            aria-label="Email to add"
            className="h-8 min-w-0 flex-1 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <Button type="submit">Add someone</Button>
        </form>
        <ul className="mt-2 divide-y divide-border">
          {approved.map((r) => (
            <li key={r.email} className={rowClass}>
              <Who row={r} />
              <div className="flex flex-col items-end gap-1">
                <RowAction email={r.email} action={revoke} label="Revoke" variant="destructive" />
                {env.has(r.email) && (
                  <span className="text-xs text-muted-foreground">
                    also on <Env>FILM_ALLOWED_EMAILS</Env>
                  </span>
                )}
              </div>
            </li>
          ))}
          {envOnly.map((email) => (
            <li key={email} className={rowClass}>
              <div className="min-w-0 flex-1">
                <p className="break-words">{email}</p>
                <p className="text-sm text-muted-foreground">
                  <Env>FILM_ALLOWED_EMAILS</Env> only (remove it there to take access away)
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={`Closed (${closed.length})`}>
        {closed.length === 0 ? (
          <Empty>Nobody denied or revoked.</Empty>
        ) : (
          <ul className="mt-2 divide-y divide-border">
            {closed.map((r) => (
              <li key={r.email} className={rowClass}>
                <Who row={r} />
                <div className="flex gap-2">
                  <RowAction email={r.email} action={approve} label="Approve" />
                  <RowAction email={r.email} action={reopen} label="Reopen" />
                </div>
              </li>
            ))}
          </ul>
        )}
        <Empty>
          Reopen lets them ask again. Denied requests are deleted after 12
          months.
        </Empty>
      </Section>
    </Page>
  );
}

function Page({ children }: { children: React.ReactNode }) {
  return (
    <section className="py-20">
      <div className="mx-auto max-w-3xl px-6">
        <Link
          href="/photography/film"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" />
          Back to Film
        </Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">Film access</h1>
        {children}
      </div>
    </section>
  );
}
