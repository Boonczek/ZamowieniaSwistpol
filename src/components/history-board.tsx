"use client";

import { useMemo, useState } from "react";
import { actionLabel, formatRelativeTimestamp, historyCategory } from "@/lib/format";
import type { HistoryEntry } from "@/lib/types";

type Filter = "all" | "orders" | "warehouse";

function detailText(entry: HistoryEntry): string {
  const details = entry.details;
  const parts = [
    details.order_number,
    details.customer_name,
    details.dimension,
    details.name,
    details.description,
  ]
    .filter((value) => typeof value === "string" && value.trim())
    .map((value) => String(value));

  if (typeof details.quantity === "number" || typeof details.quantity === "string") {
    parts.push(`ilość ${details.quantity}`);
  }
  if (typeof details.delta === "number") {
    parts.push(`zmiana ${details.delta > 0 ? "+" : ""}${details.delta}`);
  }

  return parts.join(" · ");
}

export function HistoryBoard({
  entries,
  loadError,
}: {
  entries: HistoryEntry[];
  loadError: string | null;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return entries.filter((entry) => {
      const category = historyCategory(entry.entity_type);
      if (filter === "orders" && category !== "orders") {
        return false;
      }
      if (filter === "warehouse" && category !== "warehouse") {
        return false;
      }
      if (!needle) {
        return true;
      }
      const haystack = `${entry.actor_name} ${detailText(entry)} ${actionLabel(entry.action)}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [entries, filter, query]);

  return (
    <div>
      {loadError ? (
        <p className="mb-4 rounded-md border-2 border-danger bg-danger-bg px-4 py-3 text-lg font-bold text-danger">
          {loadError}
        </p>
      ) : null}

      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        {(
          [
            ["all", "Wszystko"],
            ["orders", "Zamówienia"],
            ["warehouse", "Magazyn"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`min-h-12 rounded-md border-2 border-line px-4 text-lg font-black ${
              filter === value ? "bg-accent text-accent-ink" : "bg-surface"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <label className="mb-4 block text-base font-bold">
        Szukaj po nazwisku albo wymiarze drewna
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="mt-1 min-h-12 w-full rounded-md border-2 border-line bg-surface px-3 text-lg"
          placeholder="np. Kowalski albo 50x150"
        />
      </label>

      {visible.length === 0 ? (
        <p className="rounded-lg border-2 border-line bg-surface p-6 text-xl font-bold">
          Brak wpisów w historii zmian.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((entry) => (
            <li
              key={entry.id}
              className="rounded-lg border-2 border-line bg-surface p-4 shadow-[4px_4px_0_0_#111111]"
            >
              <p className="text-lg font-black">{actionLabel(entry.action)}</p>
              <p className="mt-1 text-base font-semibold">{entry.actor_name}</p>
              {detailText(entry) ? (
                <p className="mt-1 text-base font-medium">{detailText(entry)}</p>
              ) : null}
              <p className="mt-2 text-base font-bold">
                {formatRelativeTimestamp(entry.created_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
