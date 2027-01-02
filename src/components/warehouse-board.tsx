"use client";

import { useMemo, useState } from "react";
import {
  adjustStockAction,
  saveWarehouseItemAction,
  setStockAction,
} from "@/app/(app)/magazyn/actions";
import { QuantityKeypad } from "@/components/quantity-keypad";
import { useToast } from "@/components/toast-provider";
import { formatQuantity } from "@/lib/format";
import type { UserRole } from "@/lib/roles";
import type { WarehouseItem } from "@/lib/types";

export function WarehouseBoard({
  role,
  items,
  loadError,
}: {
  role: UserRole;
  items: WarehouseItem[];
  loadError: string | null;
}) {
  const { showToast } = useToast();
  const [stock, setStock] = useState(items);
  const [shortagesOnly, setShortagesOnly] = useState(false);
  const [lockedId, setLockedId] = useState<string | null>(null);
  const [keypadItem, setKeypadItem] = useState<WarehouseItem | null>(null);
  const [editing, setEditing] = useState<WarehouseItem | "new" | null>(null);

  const shortages = stock.filter((item) => item.quantity < item.min_threshold);
  const visible = useMemo(
    () =>
      shortagesOnly
        ? stock.filter((item) => item.quantity < item.min_threshold)
        : stock,
    [shortagesOnly, stock],
  );

  const lock = (itemId: string) => {
    setLockedId(itemId);
    window.setTimeout(() => {
      setLockedId((current) => (current === itemId ? null : current));
    }, 500);
  };

  const adjust = async (item: WarehouseItem, delta: number) => {
    if (lockedId === item.id) {
      return;
    }
    lock(item.id);
    const previous = item.quantity;
    const optimistic = previous + delta;
    if (optimistic < 0) {
      showToast("Stan magazynowy nie może być ujemny.", "error");
      return;
    }
    setStock((current) =>
      current.map((entry) =>
        entry.id === item.id ? { ...entry, quantity: optimistic } : entry,
      ),
    );
    const result = await adjustStockAction({ itemId: item.id, delta });
    if (!result.ok) {
      setStock((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, quantity: previous } : entry,
        ),
      );
      showToast(result.message, "error");
      return;
    }
    if (typeof result.quantity === "number") {
      setStock((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, quantity: result.quantity ?? entry.quantity } : entry,
        ),
      );
    }
    showToast(result.message, "ok");
  };

  const downloadCsv = () => {
    const header = "nazwa,wymiar,ilosc,jednostka,prog,lokalizacja";
    const rows = stock.map((item) =>
      [item.name, item.dimension ?? "", item.quantity, item.unit, item.min_threshold, item.location ?? ""]
        .map((value) => `"${String(value).replaceAll('"', '""')}"`)
        .join(","),
    );
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "stan-magazynu-swistpol.csv";
    link.click();
    URL.revokeObjectURL(url);
    showToast("Pobrano stan magazynu.", "ok");
  };

  return (
    <div>
      {loadError ? (
        <p className="mb-4 rounded-md border-2 border-danger bg-danger-bg px-4 py-3 text-lg font-bold text-danger">
          {loadError}
        </p>
      ) : null}

      {shortages.length > 0 ? (
        <div className="mb-4 rounded-md border-2 border-danger bg-danger-bg px-4 py-3">
          <p className="text-xl font-black text-danger">
            Braki magazynowe: {shortages.length} pozycji
          </p>
          <button
            type="button"
            onClick={() => setShortagesOnly((value) => !value)}
            className="mt-3 min-h-12 rounded-md border-2 border-line bg-surface px-4 text-lg font-black"
          >
            {shortagesOnly ? "Pokaż cały magazyn" : "Tylko braki"}
          </button>
        </div>
      ) : null}

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        {role === "manager" ? (
          <>
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="min-h-12 rounded-md border-2 border-line bg-header px-4 text-lg font-black text-header-text"
            >
              Nowa pozycja
            </button>
            <button
              type="button"
              onClick={downloadCsv}
              className="min-h-12 rounded-md border-2 border-line bg-accent px-4 text-lg font-black text-accent-ink"
            >
              Pobierz stan magazynu (CSV)
            </button>
          </>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-lg border-2 border-line bg-surface p-6 text-xl font-bold">
          {shortagesOnly ? "Brak braków magazynowych." : "Magazyn jest pusty."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((item) => {
            const locked = lockedId === item.id;
            const low = item.quantity < item.min_threshold;
            return (
              <li
                key={item.id}
                className={`rounded-lg border-2 p-4 shadow-[6px_6px_0_0_#111111] ${
                  low ? "border-danger bg-danger-bg" : "border-line bg-surface"
                }`}
              >
                <div className="flex flex-col gap-1">
                  <h2 className="text-2xl font-black">{item.dimension || item.name}</h2>
                  <p className="text-base font-semibold">
                    {item.name}
                    {item.location ? ` · ${item.location}` : ""} · próg{" "}
                    {formatQuantity(item.min_threshold)} {item.unit}
                  </p>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => void adjust(item, -5)}
                    className="min-h-12 rounded-md border-2 border-line bg-surface text-xl font-black disabled:opacity-60"
                  >
                    {locked ? "…" : "−5"}
                  </button>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => void adjust(item, -1)}
                    className="min-h-12 rounded-md border-2 border-line bg-surface text-xl font-black disabled:opacity-60"
                  >
                    {locked ? "…" : "−1"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setKeypadItem(item)}
                    className="col-span-2 min-h-12 rounded-md border-2 border-line bg-accent text-2xl font-black text-accent-ink sm:col-span-1"
                  >
                    {formatQuantity(item.quantity)} {item.unit}
                  </button>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => void adjust(item, 1)}
                    className="min-h-12 rounded-md border-2 border-line bg-surface text-xl font-black disabled:opacity-60"
                  >
                    {locked ? "…" : "+1"}
                  </button>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => void adjust(item, 5)}
                    className="min-h-12 rounded-md border-2 border-line bg-surface text-xl font-black disabled:opacity-60"
                  >
                    {locked ? "…" : "+5"}
                  </button>
                </div>
                {role === "manager" ? (
                  <button
                    type="button"
                    onClick={() => setEditing(item)}
                    className="mt-3 min-h-12 w-full rounded-md border-2 border-line bg-surface text-lg font-bold"
                  >
                    Edytuj kartotekę
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {keypadItem ? (
        <QuantityKeypad
          title={`Stan: ${keypadItem.dimension || keypadItem.name}`}
          initialValue={keypadItem.quantity}
          onCancel={() => setKeypadItem(null)}
          onConfirm={(value) => {
            const item = keypadItem;
            setKeypadItem(null);
            void (async () => {
              const previous = item.quantity;
              setStock((current) =>
                current.map((entry) =>
                  entry.id === item.id ? { ...entry, quantity: value } : entry,
                ),
              );
              const result = await setStockAction({ itemId: item.id, quantity: value });
              if (!result.ok) {
                setStock((current) =>
                  current.map((entry) =>
                    entry.id === item.id ? { ...entry, quantity: previous } : entry,
                  ),
                );
                showToast(result.message, "error");
                return;
              }
              showToast(result.message, "ok");
            })();
          }}
        />
      ) : null}

      {editing ? (
        <WarehouseEditor
          item={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(message, ok) => {
            showToast(message, ok ? "ok" : "error");
            if (ok) {
              setEditing(null);
              window.location.reload();
            }
          }}
        />
      ) : null}
    </div>
  );
}

function WarehouseEditor({
  item,
  onClose,
  onSaved,
}: {
  item: WarehouseItem | null;
  onClose: () => void;
  onSaved: (message: string, ok: boolean) => void;
}) {
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-black/60 p-3">
      <form
        className="mx-auto my-6 w-full max-w-lg rounded-lg border-2 border-line bg-surface p-4"
        action={async (formData) => {
          const result = await saveWarehouseItemAction(formData);
          onSaved(result.message, result.ok);
        }}
      >
        {item ? <input type="hidden" name="itemId" value={item.id} /> : null}
        <h2 className="text-2xl font-black">
          {item ? "Edytuj pozycję" : "Nowa pozycja magazynowa"}
        </h2>
        <label className="mt-4 block text-base font-bold">
          Nazwa
          <input
            name="name"
            defaultValue={item?.name ?? ""}
            required
            className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
          />
        </label>
        <label className="mt-3 block text-base font-bold">
          Wymiar drewna
          <input
            name="dimension"
            defaultValue={item?.dimension ?? ""}
            className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
          />
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-base font-bold">
            Ilość
            <input
              name="quantity"
              type="number"
              min="0"
              step="0.001"
              defaultValue={item?.quantity ?? 0}
              className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
            />
          </label>
          <label className="block text-base font-bold">
            Próg minimum
            <input
              name="minThreshold"
              type="number"
              min="0"
              step="0.001"
              defaultValue={item?.min_threshold ?? 0}
              className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
            />
          </label>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-base font-bold">
            Jednostka
            <input
              name="unit"
              defaultValue={item?.unit ?? "szt"}
              className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
            />
          </label>
          <label className="block text-base font-bold">
            Lokalizacja
            <input
              name="location"
              defaultValue={item?.location ?? ""}
              className="mt-1 min-h-12 w-full rounded-md border-2 border-line px-3 text-lg"
            />
          </label>
        </div>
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
            className="min-h-12 rounded-md border-2 border-line bg-accent text-lg font-black text-accent-ink"
          >
            Zapisz
          </button>
        </div>
      </form>
    </div>
  );
}
