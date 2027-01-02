import "server-only";

import { createClient } from "@/lib/supabase/server";
import { polishError } from "@/lib/errors";
import {
  asNumber,
  asPriority,
  asStatus,
  type HistoryEntry,
  type OrderItem,
  type OrderRecord,
  type WarehouseItem,
} from "@/lib/types";

type LoadResult<T> = {
  data: T;
  error: string | null;
};

function mapWarehouse(row: Record<string, unknown>): WarehouseItem {
  return {
    id: String(row.id),
    sku: (row.sku as string | null) ?? null,
    name: String(row.name ?? ""),
    dimension: (row.dimension as string | null) ?? (row.name as string | null),
    unit: String(row.unit ?? "szt"),
    quantity: asNumber(row.quantity),
    min_threshold: asNumber(row.min_threshold),
    location: (row.location as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
  };
}

function mapOrderItem(row: Record<string, unknown>): OrderItem {
  return {
    id: String(row.id),
    order_id: String(row.order_id),
    warehouse_item_id: (row.warehouse_item_id as string | null) ?? null,
    description: String(row.description ?? ""),
    dimension: (row.dimension as string | null) ?? (row.description as string | null),
    quantity: asNumber(row.quantity, 1),
    is_done: Boolean(row.is_done),
    done_by: (row.done_by as string | null) ?? null,
    done_at: (row.done_at as string | null) ?? null,
  };
}

export async function loadWarehouseItems(): Promise<LoadResult<WarehouseItem[]>> {
  const supabase = await createClient();
  const primary = await supabase
    .from("warehouse_items")
    .select("id, sku, name, dimension, unit, quantity, min_threshold, location, notes")
    .order("name", { ascending: true });

  const fallback = primary.error
    ? await supabase
        .from("warehouse_items")
        .select("id, sku, name, unit, quantity, location, notes")
        .order("name", { ascending: true })
    : null;

  const data = fallback ? fallback.data : primary.data;
  const error = fallback ? fallback.error : primary.error;

  if (error) {
    return {
      data: [],
      error: polishError(error, "Nie udało się pobrać stanu magazynowego."),
    };
  }

  return {
    data: (data ?? []).map((row) => mapWarehouse(row as Record<string, unknown>)),
    error: null,
  };
}

export async function loadOrders(): Promise<LoadResult<OrderRecord[]>> {
  const supabase = await createClient();
  const primary = await supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, status, notes, priority, due_date, created_at, order_items(id, order_id, warehouse_item_id, description, dimension, quantity, is_done, done_by, done_at)",
    )
    .neq("status", "cancelled")
    .order("created_at", { ascending: false });

  const fallback = primary.error
    ? await supabase
        .from("orders")
        .select(
          "id, order_number, customer_name, status, notes, created_at, order_items(id, order_id, warehouse_item_id, description, quantity, is_done, done_by, done_at)",
        )
        .neq("status", "cancelled")
        .order("created_at", { ascending: false })
    : null;

  const data = fallback ? fallback.data : primary.data;
  const error = fallback ? fallback.error : primary.error;

  if (error) {
    return {
      data: [],
      error: polishError(error, "Nie udało się pobrać zamówień."),
    };
  }

  const orders = (data ?? []).map((row) => {
    const record = row as Record<string, unknown>;
    const items = Array.isArray(record.order_items)
      ? record.order_items.map((item) => mapOrderItem(item as Record<string, unknown>))
      : [];

    return {
      id: String(record.id),
      order_number: String(record.order_number ?? ""),
      customer_name: String(record.customer_name ?? ""),
      status: asStatus(record.status),
      notes: (record.notes as string | null) ?? null,
      priority: asPriority(record.priority),
      due_date: (record.due_date as string | null) ?? null,
      created_at: String(record.created_at ?? ""),
      items,
    } satisfies OrderRecord;
  });

  orders.sort((a, b) => {
    if (a.priority !== b.priority) {
      return a.priority === "pilny" ? -1 : 1;
    }
    if (a.due_date && b.due_date && a.due_date !== b.due_date) {
      return a.due_date.localeCompare(b.due_date);
    }
    if (a.due_date && !b.due_date) {
      return -1;
    }
    if (!a.due_date && b.due_date) {
      return 1;
    }
    return b.created_at.localeCompare(a.created_at);
  });

  return { data: orders, error: null };
}

export async function loadHistory(): Promise<LoadResult<HistoryEntry[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("change_history")
    .select("id, actor_id, entity_type, entity_id, action, details, created_at")
    .order("created_at", { ascending: false })
    .limit(300);

  if (error) {
    return {
      data: [],
      error: polishError(error, "Nie udało się pobrać historii zmian."),
    };
  }

  const actorIds = [
    ...new Set(
      (data ?? [])
        .map((row) => row.actor_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const names = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", actorIds);

    for (const profile of profiles ?? []) {
      names.set(
        profile.id,
        profile.full_name?.trim() || profile.email || "Użytkownik",
      );
    }
  }

  return {
    data: (data ?? []).map((row) => ({
      id: String(row.id),
      actor_id: row.actor_id,
      actor_name: row.actor_id ? names.get(row.actor_id) ?? "Użytkownik" : "System",
      entity_type: String(row.entity_type ?? ""),
      entity_id: row.entity_id,
      action: String(row.action ?? ""),
      details:
        row.details && typeof row.details === "object"
          ? (row.details as Record<string, unknown>)
          : {},
      created_at: String(row.created_at ?? ""),
    })),
    error: null,
  };
}
