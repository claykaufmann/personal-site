"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { NOTE_MAX } from "@/lib/film-access-rules";
import { requestAccess, type RequestState } from "./actions";

export function RequestAccessForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<RequestState, FormData>(
    requestAccess,
    {}
  );
  const [note, setNote] = useState("");

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="note" className="text-sm font-medium">
        How do I know you? <span className="text-muted-foreground font-normal">(optional)</span>
      </label>
      <textarea
        id="note"
        name="note"
        rows={3}
        maxLength={NOTE_MAX}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <p className="text-xs text-muted-foreground">
        {note.length}/{NOTE_MAX}. Your request stores your name, email and
        this note so I can decide. Cancel it any time.
      </p>
      {state.error && (
        <p className="text-sm text-destructive">{state.error}</p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Request access"}
      </Button>
    </form>
  );
}
