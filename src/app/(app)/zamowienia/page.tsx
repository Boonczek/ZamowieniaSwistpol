import { OrdersBoard } from "@/components/orders-board";
import { RoleNotice } from "@/components/role-notice";
import { requireSessionProfile } from "@/lib/auth";
import { loadOrders, loadWarehouseItems } from "@/lib/data";

export default async function OrdersPage() {
  const session = await requireSessionProfile();

  if (!session.profile) {
    return null;
  }

  const [orders, stock] = await Promise.all([loadOrders(), loadWarehouseItems()]);

  return (
    <>
      <h1 className="mb-4 text-3xl font-black">Bieżące zamówienia</h1>
      <RoleNotice
        role={session.profile.role}
        managerText="Dodajesz, edytujesz i duplikujesz zamówienia. Drukujesz kartę na halę."
        workerText="Odhaczasz pozycje, zdejmujesz towar z magazynu i oznaczasz zamówienie jako GOTOWE."
      />
      <OrdersBoard
        role={session.profile.role}
        orders={orders.data}
        stock={stock.data}
        loadError={orders.error ?? stock.error}
      />
    </>
  );
}
