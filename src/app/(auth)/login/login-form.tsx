"use client";

import { useActionState } from "react";
import { loginAction, type AuthActionState } from "../actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

export function LoginForm({
  callbackUrl,
  prefillEmail = "",
  prefillPassword = "",
}: {
  callbackUrl: string;
  prefillEmail?: string;
  prefillPassword?: string;
}) {
  const [state, formAction, pending] = useActionState<AuthActionState, FormData>(
    loginAction,
    {},
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />

      {state.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}

      <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={prefillEmail}
          placeholder="you@company.co.uk"
        />
      </Field>

      <Field label="Password" htmlFor="password" error={state.fieldErrors?.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          defaultValue={prefillPassword}
          placeholder="••••••••"
        />
      </Field>

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>

      {prefillEmail && (
        <p className="text-center text-xs text-slate-400">
          Dev mode — demo account prefilled. Just hit Sign in.
        </p>
      )}
    </form>
  );
}
