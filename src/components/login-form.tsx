"use client";

import { useActionState } from "react";
import { LogIn } from "lucide-react";
import { loginAction, type LoginState } from "@/app/login/actions";

const initialState: LoginState = { error: null };

export function LoginForm({ configured }: { configured: boolean }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className="text-lg font-bold">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          required
          disabled={!configured || pending}
          className="min-h-14 rounded-md border-2 border-line bg-surface px-4 text-lg text-foreground disabled:cursor-not-allowed disabled:bg-background"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="password" className="text-lg font-bold">
          Hasło
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={!configured || pending}
          className="min-h-14 rounded-md border-2 border-line bg-surface px-4 text-lg text-foreground disabled:cursor-not-allowed disabled:bg-background"
        />
      </div>

      {state.error ? (
        <p
          role="alert"
          className="rounded-md border-2 border-danger bg-danger-bg px-4 py-3 text-base font-semibold text-danger"
        >
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={!configured || pending}
        className="inline-flex min-h-14 items-center justify-center gap-3 rounded-md border-2 border-line bg-accent px-5 text-lg font-bold text-accent-ink disabled:cursor-not-allowed disabled:opacity-60"
      >
        <LogIn aria-hidden="true" className="size-6" />
        {pending ? "Logowanie…" : "Zaloguj się"}
      </button>
    </form>
  );
}
