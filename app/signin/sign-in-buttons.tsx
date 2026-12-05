"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

const LABELS = { google: "Continue with Google", apple: "Continue with Apple" };

export function SignInButtons({
  providers,
  next,
}: {
  providers: Array<keyof typeof LABELS>;
  next: string;
}) {
  const [pending, setPending] = useState<string | null>(null);

  const signIn = async (provider: keyof typeof LABELS) => {
    setPending(provider);
    const { error } = await authClient.signIn.social({
      provider,
      callbackURL: next,
      errorCallbackURL: `/signin?error=1&next=${encodeURIComponent(next)}`,
    });
    if (error) setPending(null);
  };

  if (providers.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Sign-in isn&apos;t set up yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {providers.map((p) => (
        <Button
          key={p}
          variant="outline"
          size="lg"
          className="w-full"
          disabled={pending !== null}
          onClick={() => signIn(p)}
        >
          {pending === p ? "Redirecting…" : LABELS[p]}
        </Button>
      ))}
    </div>
  );
}

export function SignOutButton({ next }: { next: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      size="lg"
      className="w-full"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await authClient.signOut();
        router.replace(`/signin?next=${encodeURIComponent(next)}`);
        router.refresh();
      }}
    >
      Use a different account
    </Button>
  );
}
