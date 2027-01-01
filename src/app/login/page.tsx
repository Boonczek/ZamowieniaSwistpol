import { Warehouse } from "lucide-react";
import { LoginForm } from "@/components/login-form";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default function LoginPage() {
  const configured = isSupabaseConfigured();

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-8">
      <section className="w-full max-w-md rounded-lg border-2 border-line bg-surface p-6 shadow-[6px_6px_0_0_#111111] sm:p-8">
        <div className="mb-6 flex items-start gap-3">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-md border-2 border-line bg-accent">
            <Warehouse aria-hidden="true" className="size-8" />
          </div>
          <div>
            <p className="text-sm font-bold uppercase tracking-wide">
              Tartak Świstpol
            </p>
            <h1 className="text-3xl font-black leading-tight">Logowanie</h1>
          </div>
        </div>

        <p className="mb-6 text-base font-medium text-muted">
          Aplikacja zamknięta. Konta zakłada kierownik. Nie ma publicznej
          rejestracji.
        </p>

        {!configured ? (
          <p
            role="alert"
            className="mb-6 rounded-md border-2 border-danger bg-danger-bg px-4 py-3 text-base font-semibold text-danger"
          >
            Brak konfiguracji połączenia z bazą. Ustaw zmienne
            NEXT_PUBLIC_SUPABASE_URL oraz NEXT_PUBLIC_SUPABASE_ANON_KEY.
          </p>
        ) : null}

        <LoginForm configured={configured} />
      </section>
    </main>
  );
}
