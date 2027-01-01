import { ScrollText } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { RoleNotice } from "@/components/role-notice";
import { requireSessionProfile } from "@/lib/auth";

export default async function HistoryPage() {
  const session = await requireSessionProfile();

  if (!session.profile) {
    return null;
  }

  return (
    <>
      <h1 className="mb-4 text-3xl font-black">Historia zmian</h1>
      <RoleNotice
        role={session.profile.role}
        managerText="Zobaczysz tu zmiany zamówień i stanów magazynowych."
        workerText="Zobaczysz tu zmiany zamówień i stanów magazynowych."
      />
      <EmptyState
        icon={ScrollText}
        title="Brak wpisów w historii zmian"
        description="Historia pojawi się tutaj, gdy zaczną się zmiany zamówień i stanów magazynowych."
      />
    </>
  );
}
