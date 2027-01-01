import { ClipboardList } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { RoleNotice } from "@/components/role-notice";
import { requireSessionProfile } from "@/lib/auth";

export default async function OrdersPage() {
  const session = await requireSessionProfile();

  if (!session.profile) {
    return null;
  }

  return (
    <>
      <h1 className="mb-4 text-3xl font-black">Bieżące zamówienia</h1>
      <RoleNotice
        role={session.profile.role}
        managerText="W kolejnym etapie dodasz, edytujesz i usuniesz zamówienia oraz zmienisz ich status."
        workerText="W kolejnym etapie zobaczysz zamówienia i oznaczysz pozycje jako wykonane."
      />
      <EmptyState
        icon={ClipboardList}
        title="Brak bieżących zamówień"
        description="Lista zamówień pojawi się tutaj po uruchomieniu obsługi zamówień. Na razie ekran jest gotowy pod dalszą pracę."
      />
    </>
  );
}
