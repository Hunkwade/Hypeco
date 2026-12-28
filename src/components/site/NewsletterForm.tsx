import { useState, type FormEvent } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/button";

const emailSchema = z.string().trim().email().max(254);

// Stage 2 sends this to the Apps Script API; for now it only confirms on screen.
export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "error" | "done">("idle");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setState(emailSchema.safeParse(email).success ? "done" : "error");
  }

  if (state === "done") {
    return (
      <p
        role="status"
        className="border border-primary px-4 py-4 font-display text-xl font-bold uppercase"
      >
        You're on the list.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="newsletter-email" className="sr-only">
          Email address
        </label>
        <input
          id="newsletter-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@email.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setState("idle");
          }}
          aria-invalid={state === "error"}
          aria-describedby={state === "error" ? "newsletter-error" : undefined}
          className="h-13 min-w-0 flex-1 rounded-sm border border-border bg-background px-4 text-base text-foreground placeholder:text-muted-foreground focus:border-primary"
        />
        <Button type="submit" size="xl">
          Sign me up
        </Button>
      </div>
      {state === "error" && (
        <p id="newsletter-error" role="alert" className="text-sm text-destructive">
          Enter a valid email address.
        </p>
      )}
    </form>
  );
}
