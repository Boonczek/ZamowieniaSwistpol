import { Warehouse } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { RoleNotice } from "@/components/role-notice";
import { requireSessionProfile } from "@/lib/auth";

export default async function WarehousePage() {
  const session = await requireSessionProfile();

  if (!session.profile) {
    return null;
  }

  return (
    <>
      <h1 className="mb-4 text-3xl font-black">Stan magazynowy</h1>
      <RoleNotice
        role={session.profile.role}
        managerText="W kolejnym etapie dodasz i poprawisz pozycje magazynowe."
        workerText="W kolejnym etapie zmienisz stan przyciskami +1 i −1."
      />
      <EmptyState
        icon={Warehouse}
        title="Magazyn jest pusty"
        description="Stan magazynowy pojawi się tutaj po uruchomieniu kartoteki. Na razie ekran jest gotowy pod dalszą pracę."
      />
    </>
  );
}
