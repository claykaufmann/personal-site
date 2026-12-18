"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

/**
 * "email · sign out" line for the film pages. Fetching the session on
 * mount also refreshes the login cookie, so regular visitors stay signed in.
 */
export function SignedInAs({ email }: { email: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    authClient.getSession().catch(() => {});
  }, []);

  const signOut = async () => {
    setBusy(true);
    await authClient.signOut();
    router.push("/photography");
    router.refresh();
  };

  return (
    <p className="text-sm text-muted-foreground">
      <span className="hidden sm:inline">{email} · </span>
      <button
        type="button"
        onClick={signOut}
        disabled={busy}
        className="hover:text-foreground transition-colors disabled:opacity-50"
      >
        sign out
      </button>
    </p>
  );
}
