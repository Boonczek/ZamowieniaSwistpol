"use client";

import { useMemo, useState, useTransition } from "react";
import {
  completeOrderAction,
  deductStockForLineAction,
  duplicateOrderAction,
  saveOrderAction,
  toggleOrderLineAction,
} from "@/app/(app)/zamowienia/actions";
import { useToast } from "@/components/toast-provider";
import { formatDueDate, formatQuantity, priorityLabel, statusLabel } from "@/lib/format";
import type { UserRole } from "@/lib/roles";
import { itemDimension, type OrderRecord, type WarehouseItem } from "@/lib/types";

type DraftLine = {
  description: string;
  dimension: string;
  quantity: string;
  warehouseItemId: string;
};

const emptyLine = (): DraftLine => ({
  description: "",
  dimension: "",
  quantity: "1",
  warehouseItemId: "",
});

function findStock(itemDimensionValue: string, warehouseItemId: string | null, stock: WarehouseItem[]) {
  if (warehouseItemId) {
    return stock.find((entry) => entry.id === warehouseItemId) ?? null;
  }
  const needle = itemDimensionValue.trim().toLowerCase();
  if (!needle) {
    return null;
  }
  return (
    stock.find(
      (entry) =>
        (entry.dimension ?? "").trim().toLowerCase() === needle ||
        entry.name.trim().toLowerCase() === needle,
    ) ?? null
  );
}

export function OrdersBoard({
  role,
  orders,
  stock,
  loadError,
}: {
  role: UserRole;
  orders: OrderRecord[];
  stock: WarehouseItem[];
  loadError: string | null;
}) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [todoOnly, setTodoOnly] = useState(role === "worker");
  const [editing, setEditing] = useState<OrderRecord | "new" | null>(null);
  const [printId, setPrintId] = useState<string | null>(null);
  const [deductOffer, setDeductOffer] = useState<{ itemId: string; label: string } | null>(null);

  const visibleOrders = useMemo(() => {
    return orders.filter((order) => {
      if (!todoOnly) {
        return true;
      }
      if (order.status === "completed") {
        return false;
      }
      return order.items.some((item) => !item.is_done);
    });
  }, [orders, todoOnly]);

  const run = (work: () => Promise<{ ok: boolean; message: string }>) => {
    startTransition(async () => {
      const result = await work();
      showToast(result.message, result.ok ? "ok" : "error");
    });
  };

  const printOrder = (orderId: string) => {
    setPrintId(orderId);
    window.setTimeout(() => {
      window.print();
      setPrintId(null);
    }, 50);
  };

  return (
    <div className={printId ? "print-mode" : undefined}>
      {loadError ? (
        <p className="mb-4 rounded-md border-2 border-danger bg-danger-bg px-4 py-3 text-lg font-bold text-danger">
          {loadError}
        </p>
      ) : null}

      <div className="no-print mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          onClick={() => setTodoOnly((value) => !value)}
          className={`min-h-12 rounded-md border-2 border-line px-4 text-lg font-black ${
            todoOnly ? "bg-accent text-accent-ink" : "bg-surface"
          }`}
        >
          Tylko do zrobienia
        </button>
        {role === "manager" ? (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="min-h-12 rounded-md border-2 border-line bg-header px-4 text-lg font-black text-header-text"
          >
            Nowe zamówienie
          </button>
        ) : null}
      </div>

      {visibleOrders.length === 0 ? (
        <p className="rounded-lg border-2 border-line bg-surface p-6 text-xl font-bold">
          {todoOnly ? "Brak pozycji do zrobienia." : "Brak bieżących zamówień."}
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {visibleOrders.map((order) => {
            const lines = todoOnly ? order.items.filter((item) => !item.is_done) : order.items;
            const allDone =
              order.items.length > 0 && order.items.every((item) => item.is_done);
            const showComplete = allDone && order.status !== "completed";

            return (
              <li
                key={order.id}
                className={`order-card rounded-lg border-2 border-line bg-surface p-4 shadow-[6px_6px_0_0_#111111] ${
                  printId === order.id ? "print-active" : ""
                }`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-sm font-black uppercase tracking-wide">
                      {order.order_number}
                    </p>
                    <h2 className="text-2xl font-black">{order.customer_name}</h2>
                    <p className="mt-1 text-base font-semibold">
                      {priorityLabel(order.priority)} · termin {formatDueDate(order.due_date)} ·{" "}
                      {statusLabel(order.status)}
                    </p>
                    {order.notes ? (
                      <p className="mt-2 text-base font-medium">{order.notes}</p>
                    ) : null}
                  </div>
                  {order.priority === "pilny" ? (
                    <span className="inline-flex min-h-12 items-center rounded-md border-2 border-line bg-danger-bg px-3 text-lg font-black text-danger">
                      PILNE
                    </span>
                  ) : null}
                </div>

                <ul className="mt-4 flex flex-col gap-2">
                  {lines.map((item) => {
                    const dimension = itemDimension(item);
                    const match = findStock(dimension, item.warehouse_item_id, stock);
                    return (
                      <li
                        key={item.id}
                        className="rounded-md border-2 border-line bg-background p-3"
                      >
                        <label className="flex min-h-12 items-start gap-3">
                          <input
                            type="checkbox"
                            checked={item.is_done}
                            disabled={pending || order.status === "completed"}
                            onChange={(event) => {
                              const done = event.target.checked;
                              run(async () => {
                                const result = await toggleOrderLineAction({
                                  itemId: item.id,
                                  done,
                                });
                                if (result.ok && done && match) {
                                  setDeductOffer({
                                    itemId: item.id,
                                    label: dimension || item.description,
                                  });
                                }
                                return result;
                              });
                            }}
                            className="mt-1 size-12 shrink-0 accent-black"
                          />
                          <span>
                            <span className={`block text-lg font-black ${item.is_done ? "line-through" : ""}`}>
                              {item.description}
                            </span>
                            <span className="block text-base font-semibold">
                              {dimension ? `Wymiar: ${dimension} · ` : ""}
                              {formatQuantity(item.quantity)} szt.
                              {match ? ` · magazyn: ${formatQuantity(match.quantity)}` : ""}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>

                {showComplete ? (
                  <div className="no-print mt-4 rounded-md border-2 border-line bg-ok-bg p-3">
                    <p className="text-lg font-black text-ok">
                      Wszystkie pozycje są odhaczone.
                    </p>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => run(() => completeOrderAction(order.id))}
                      className="mt-3 min-h-12 w-full rounded-md border-2 border-line bg-ok px-4 text-lg font-black text-white"
                    >
                      Oznacz zamówienie jako GOTOWE
                    </button>
                  </div>
                ) : null}

                <div className="no-print mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() => printOrder(order.id)}
                    className="min-h-12 rounded-md border-2 border-line bg-surface px-4 text-lg font-bold"
                  >
                    Drukuj kartę zamówienia
                  </button>
                  {role === "manager" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditing(order)}
                        className="min-h-12 rounded-md border-2 border-line bg-accent px-4 text-lg font-black text-accent-ink"
                      >
                        Edytuj zamówienie
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => run(() => duplicateOrderAction(order.id))}
                        className="min-h-12 rounded-md border-2 border-line bg-header px-4 text-lg font-black text-header-text"
                      >
                        Duplikuj dla klienta
                      </button>
                    </>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {deductOffer ? (
        <div className="no-print fixed inset-x-0 bottom-24 z-30 mx-auto w-[calc(100%-1.5rem)] max-w-lg rounded-lg border-2 border-line bg-surface p-4 shadow-[6px_6px_0_0_#111111] md:bottom-6">
          <p className="text-lg font-black">
            Wymiar {deductOffer.label} jest w magazynie.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                const itemId = deductOffer.itemId;
                setDeductOffer(null);
                run(() => deductStockForLineAction({ itemId }));
              }}
              className="min-h-12 rounded-md border-2 border-line bg-accent px-4 text-lg font-black text-accent-ink"
            >
              Zdejmij ze stanu magazynowego
            </button>
            <button
              type="button"
              onClick={() => setDeductOffer(null)}
              className="min-h-12 rounded-md border-2 border-line bg-surface px-4 text-lg font-bold"
            >
              Zostaw stan bez zmian
            </button>
          </div>
        </div>
      ) : null}

      {editing ? (
        <OrderEditor
          order={editing === "new" ? null : editing}
          stock={stock}
          pending={pending}
          onClose={() => setEditing(null)}
          onSave={(formData) => {
            run(async () => {
              const result = await saveOrderAction(formData);
              if (result.ok) {
                setEditing(null);
              }
              return result;
            });
          }}
        />
      ) : null}
    </div>
  );
}

function OrderEditor({
  order,
  stock,
  pending,
  onClose,
  onSave,
}: {
  order: OrderRecord | null;
  stock: WarehouseItem[];
  pending: boolean;
  onClose: () => void;
  onSave: (formData: FormData) => void;
}) {
  const [customerName, setCustomerName] = useState(order?.customer_name ?? "");
  const [notes, setNotes] = useState(order?.notes ?? "");
  const [priority, setPriority] = useState(order?.priority ?? "normalny");
  const [dueDate, setDueDate] = useState(order?.due_date ?? "");
  const [lines, setLines] = useState<DraftLine[]>(
    order?.items.map((item) => ({
      description: item.description,
      dimension: item.dimension ?? item.description,
      quantity: String(item.quantity),
      warehouseItemId: item.warehouse_item_id ?? "",
    })) ?? [emptyLine()],
  );

  return (
    <div className="no-print fixed inset-0 z-40 overflow-y-auto bg-black/60 p-3">
      <form
        className="mx-auto my-6 w-full max-w-2xl rounded-lg border-2 border-line bg-surface p-4"
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData();
          if (order) {
            formData.set("orderId", order.id);
          }
          formData.set("customerName", customerName);
          formData.set("notes", notes);
          formData.set("priority", priority);
          formData.set("dueDate", dueDate);
          formData.set(
            "lines",
            JSON.stringify(
              lines.map((line) => ({
                description: line.description,
                dimension: line.dimension || line.description,
                quantity: Number(line.quantity),
                warehouseItemId: line.warehouseItemId || null,
              })),
            ),
          );
          onSave(formData);
        }}
      >
        <h2 className="text-2xl font-black">
          {order ? "Edytuj zamówienie" : "Nowe zamówienie"}
        </h2>
        <label className="mt-4 block text-base font-bold">
          Klient
          <input
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
            required
          />
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-base font-bold">
            Priorytet
            <select
              value={priority}
              onChange={(event) =>
                setPriority(event.target.value === "pilny" ? "pilny" : "normalny")
              }
              className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
            >
              <option value="normalny">Normalne</option>
              <option value="pilny">Pilne</option>
            </select>
          </label>
          <label className="block text-base font-bold">
            Termin
            <input
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
            />
          </label>
        </div>
        <label className="mt-3 block text-base font-bold">
          Uwagi
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className="mt-1 min-h-24 w-full rounded-md border-2 border-line px-3 py-2 text-lg"
          />
        </label>

        <div className="mt-4 flex flex-col gap-3">
          {lines.map((line, index) => (
            <div key={index} className="rounded-md border-2 border-line p-3">
              <label className="block text-base font-bold">
                Pozycja
                <input
                  value={line.description}
                  onChange={(event) =>
                    setLines((current) =>
                      current.map((entry, entryIndex) =>
                        entryIndex === index
                          ? { ...entry, description: event.target.value }
                          : entry,
                      ),
                    )
                  }
                  className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
                  required
                />
              </label>
              <label className="mt-2 block text-base font-bold">
                Wymiar drewna
                <input
                  value={line.dimension}
                  onChange={(event) =>
                    setLines((current) =>
                      current.map((entry, entryIndex) =>
                        entryIndex === index
                          ? { ...entry, dimension: event.target.value }
                          : entry,
                      ),
                    )
                  }
                  className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
                />
              </label>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="block text-base font-bold">
                  Ilość
                  <input
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={line.quantity}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry, entryIndex) =>
                          entryIndex === index
                            ? { ...entry, quantity: event.target.value }
                            : entry,
                        ),
                      )
                    }
                    className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
                  />
                </label>
                <label className="block text-base font-bold">
                  Powiąż z magazynem
                  <select
                    value={line.warehouseItemId}
                    onChange={(event) => {
                      const warehouseItemId = event.target.value;
                      const match = stock.find((item) => item.id === warehouseItemId);
                      setLines((current) =>
                        current.map((entry, entryIndex) =>
                          entryIndex === index
                            ? {
                                ...entry,
                                warehouseItemId,
                                dimension: match?.dimension || match?.name || entry.dimension,
                              }
                            : entry,
                        ),
                      );
                    }}
                    className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
                  >
                    <option value="">Bez powiązania</option>
                    {stock.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.dimension || item.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setLines((current) => [...current, emptyLine()])}
          className="mt-3 min-h-12 w-full rounded-md border-2 border-line bg-background text-lg font-bold"
        >
          Dodaj pozycję
        </button>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 rounded-md border-2 border-line bg-surface text-lg font-bold"
          >
            Anuluj
          </button>
          <button
            type="submit"
            disabled={pending}
            className="min-h-12 rounded-md border-2 border-line bg-accent text-lg font-black text-accent-ink"
          >
            Zapisz
          </button>
        </div>
      </form>
    </div>
  );
}
