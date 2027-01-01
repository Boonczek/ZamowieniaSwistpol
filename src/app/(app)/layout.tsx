import { Suspense, type ReactNode } from "react";
import {
  AppShellFallback,
  AuthenticatedShell,
} from "@/components/authenticated-shell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppShellFallback />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
