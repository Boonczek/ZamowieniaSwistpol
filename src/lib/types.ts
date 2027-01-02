export type OrderPriority = "pilny" | "normalny";
export type OrderStatus = "new" | "in_progress" | "completed" | "cancelled";

export type WarehouseItem = {
  id: string;
  sku: string | null;
  name: string;
  dimension: string | null;
  unit: string;
  quantity: number;
  min_threshold: number;
  location: string | null;
  notes: string | null;
};

export type OrderItem = {
  id: string;
  order_id: string;
  warehouse_item_id: string | null;
  description: string;
  dimension: string | null;
  quantity: number;
  is_done: boolean;
  done_by: string | null;
  done_at: string | null;
};

export type OrderRecord = {
  id: string;
  order_number: string;
  customer_name: string;
  status: OrderStatus;
  notes: string | null;
  priority: OrderPriority;
  due_date: string | null;
  created_at: string;
  items: OrderItem[];
};

export type HistoryEntry = {
  id: string;
  actor_id: string | null;
  actor_name: string;
  entity_type: string;
  entity_id: string | null;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
};

export type ActionResult = {
  ok: boolean;
  message: string;
};

export function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function asPriority(value: unknown): OrderPriority {
  return value === "pilny" ? "pilny" : "normalny";
}

export function asStatus(value: unknown): OrderStatus {
  if (
    value === "in_progress" ||
    value === "completed" ||
    value === "cancelled" ||
    value === "new"
  ) {
    return value;
  }
  return "new";
}

export function itemDimension(item: {
  dimension?: string | null;
  description?: string | null;
  name?: string | null;
}): string {
  return (item.dimension || item.description || item.name || "").trim();
}
