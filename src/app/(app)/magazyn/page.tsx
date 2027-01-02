import { WarehouseBoard } from "@/components/warehouse-board";
import { RoleNotice } from "@/components/role-notice";
import { requireSessionProfile } from "@/lib/auth";
import { loadWarehouseItems } from "@/lib/data";

export default async function WarehousePage() {
  const session = await requireSessionProfile();

  if (!session.profile) {
    return null;
  }

  const stock = await loadWarehouseItems();

  return (
    <>
      <h1 className="mb-4 text-3xl font-black">Stan magazynowy</h1>
      <RoleNotice
        role={session.profile.role}
        managerText="Poprawiasz kartotekę, pilnujesz braków i pobierasz stan do CSV."
        workerText="Zmieniasz stan przyciskami −5, −1, +1, +5 albo wpisujesz dokładną ilość."
      />
      <WarehouseBoard
        key={stock.data.map((item) => `${item.id}:${item.quantity}:${item.min_threshold}`).join("|")}
        role={session.profile.role}
        items={stock.data}
        loadError={stock.error}
      />
    </>
  );
}
