"use client";

import { useActionState } from "react";
import { login } from "@/lib/admin/actions/auth";
import { IDLE } from "@/lib/admin/types";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, IDLE);
  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="email" className="label">
          Email
        </label>
        <input id="email" name="email" type="email" autoComplete="username" required autoFocus className="field" />
      </div>
      <div>
        <label htmlFor="password" className="label">
          Password
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
      </div>
      {state.message && (
        <p role="alert" className="text-sm text-red-300">
          {state.message}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-rose w-full">
        {pending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
