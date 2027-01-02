import type { ReactNode } from "react";
import { ConnectionIndicator } from "@/components/connection-indicator";
import { LogoutButton } from "@/components/logout-button";
import { AppNav } from "@/components/app-nav";
import { ToastProvider } from "@/components/toast-provider";
import { requireSessionProfile } from "@/lib/auth";
import { roleLabel } from "@/lib/roles";

export async function AuthenticatedShell({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireSessionProfile();
  const displayName =
    session.profile?.full_name?.trim() || session.email || "Użytkownik";

  if (!session.profile) {
    return (
      <ToastProvider>
        <main className="flex flex-1 items-center justify-center px-4 py-8">
          <section className="w-full max-w-lg rounded-lg border-2 border-line bg-surface p-6 shadow-[6px_6px_0_0_#111111]">
            <h1 className="text-3xl font-black">Brak profilu</h1>
            <p className="mt-3 text-lg font-medium text-muted">
              {session.profileError
                ? session.profileError
                : `Konto ${session.email} jest zalogowane, ale nie ma przypisanej roli w tabeli profiles. Poproś kierownika o uzupełnienie profilu.`}
            </p>
            <div className="mt-6">
              <LogoutButton />
            </div>
          </section>
        </main>
      </ToastProvider>
    );
  }

  return (
    <ToastProvider>
      <div className="flex min-h-full flex-1 flex-col">
        <header className="no-print border-b-2 border-line bg-header text-header-text">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-accent">
                Tartak Świstpol
              </p>
              <p className="text-2xl font-black">Magazyn i zamówienia</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <ConnectionIndicator />
              <div className="rounded-md border-2 border-accent px-3 py-2">
                <p className="text-base font-bold">{displayName}</p>
                <p className="text-sm font-semibold text-accent">
                  {roleLabel(session.profile.role)}
                </p>
              </div>
              <LogoutButton />
            </div>
          </div>
        </header>

        <div className="no-print">
          <AppNav />
        </div>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 pb-28 md:pb-8">
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}

export function AppShellFallback() {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <p className="text-xl font-bold">Ładowanie…</p>
    </div>
  );
}
