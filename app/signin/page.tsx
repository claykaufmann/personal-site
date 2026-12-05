import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { enabledProviders } from "@/lib/auth";
import { getFilmViewer, safeNext } from "@/lib/film-access";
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
            <p className="mt-3 text-muted-foreground">
              You&apos;re signed in as {viewer.email}, which doesn&apos;t have
              access to the film rolls. Ask me if you&apos;d like to be added.
            </p>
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
