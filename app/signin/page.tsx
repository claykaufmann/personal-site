import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { enabledProviders } from "@/lib/auth";
import { dbConfigured } from "@/lib/db";
import { getFilmViewer, getRequester, safeNext } from "@/lib/film-access";
import { countPending, getAccessRow } from "@/lib/film-access-db";
import { PENDING_CAP } from "@/lib/film-access-rules";
import { cancelRequest } from "./actions";
import { RequestAccessForm } from "./request-access-form";
import { SignInButtons, SignOutButton } from "./sign-in-buttons";

export const metadata: Metadata = {
  title: "Sign in | Clay Kaufmann",
  robots: { index: false },
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next: rawNext, error } = await searchParams;
  const next = safeNext(rawNext);
  const viewer = await getFilmViewer();

  if (viewer.status === "allowed") redirect(next);

  return (
    <section className="py-20">
      <div className="mx-auto max-w-sm px-6">
        <Link
          href="/photography"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" />
          Back to Photography
        </Link>

        <h1 className="mt-4 text-3xl font-bold tracking-tight">Film</h1>

        {viewer.status === "denied" ? (
          <>
            <DeniedState email={viewer.email} next={next} />
            <div className="mt-8">
              <SignOutButton next={next} />
            </div>
          </>
        ) : (
          <>
            <p className="mt-3 text-muted-foreground">
              The film rolls are shared with friends and family. Sign in to see
              them.
            </p>
            {error && (
              <p className="mt-3 text-sm text-destructive">
                Sign-in didn&apos;t work. Please try again.
              </p>
            )}
            <div className="mt-8">
              <SignInButtons providers={enabledProviders} next={next} />
            </div>
          </>
        )}
      </div>
    </section>
  );
}

const formatDay = (d: Date) =>
  new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

const Text = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-3 text-muted-foreground">{children}</p>
);

/**
 * What a signed-in visitor without access sees. Whether someone gets in is
 * decided only by getFilmViewer(); their request row only picks the words.
 */
async function DeniedState({ email, next }: { email: string; next: string }) {
  // No database: the same screen as before access requests existed.
  if (!dbConfigured) {
    return (
      <Text>
        You&apos;re signed in as {email}, which doesn&apos;t have access to the film
        rolls. Ask me if you&apos;d like to be added.
      </Text>
    );
  }

  const requester = await getRequester();
  if (!requester) {
    return <Text>This account doesn&apos;t have access to the film rolls.</Text>;
  }

  let row, pending;
  try {
    [row, pending] = await Promise.all([
      getAccessRow(requester.email),
      countPending(),
    ]);
  } catch (err) {
    console.error("film access: database unavailable", err);
    return (
      <Text>
        You&apos;re signed in as {email}, which doesn&apos;t have access to the film
        rolls. Requests aren&apos;t working right now, so please try again later.
      </Text>
    );
  }

  if (row?.status === "pending") {
    return (
      <>
        <Text>
          Request sent{row.requested_at ? ` on ${formatDay(row.requested_at)}` : ""}.
          You&apos;ll get an email at {email} when it&apos;s approved.
        </Text>
        <form action={cancelRequest} className="mt-3">
          <input type="hidden" name="next" value={next} />
          <button
            type="submit"
            className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground transition-colors"
          >
            Cancel request
          </button>
        </form>
      </>
    );
  }

  if (row) {
    return <Text>This account doesn&apos;t have access to the film rolls.</Text>;
  }

  return (
    <>
      <Text>
        You&apos;re signed in as {email}. The rolls are shared with friends and
        family.
      </Text>
      <div className="mt-6">
        {pending >= PENDING_CAP ? (
          <p className="text-sm text-muted-foreground">
            Requests are paused for now. Please try again later.
          </p>
        ) : (
          <RequestAccessForm next={next} />
        )}
      </div>
    </>
  );
}
