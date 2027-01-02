"use server";

import { revalidatePath } from "next/cache";
import { requireSessionProfile } from "@/lib/auth";
import { polishError } from "@/lib/errors";
import { writeHistory } from "@/lib/history";
import { canCompleteOrderLines, canManageOrders } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { asNumber, itemDimension, type ActionResult } from "@/lib/types";

function fail(message: string): ActionResult {
  return { ok: false, message };
}

function ok(message: string): ActionResult {
  return { ok: true, message };
}

function refresh() {
  revalidatePath("/zamowienia");
  revalidatePath("/magazyn");
  revalidatePath("/historia");
}

async function requireStaff() {
  const session = await requireSessionProfile();
  if (!session.profile) {
    return { session: null, error: fail("Brak profilu. Poproś kierownika o rolę.") };
  }
  return { session, error: null };
}

export async function toggleOrderLineAction(input: {
  itemId: string;
  done: boolean;
}): Promise<ActionResult> {
  const { session, error } = await requireStaff();
  if (!session?.profile) {
    return error ?? fail("Brak sesji.");
  }
  if (!canCompleteOrderLines(session.profile.role)) {
    return fail("Brak uprawnień do oznaczania pozycji.");
  }

  const supabase = await createClient();
  const { data: item, error: itemError } = await supabase
    .from("order_items")
    .select("id, order_id, description, dimension, quantity, is_done")
    .eq("id", input.itemId)
    .maybeSingle();

  if (itemError || !item) {
    return fail(polishError(itemError, "Nie znaleziono pozycji zamówienia."));
  }

  const { error: updateError } = await supabase
    .from("order_items")
    .update({ is_done: input.done })
    .eq("id", input.itemId);

  if (updateError) {
    return fail(polishError(updateError, "Nie udało się zapisać pozycji."));
  }

  if (input.done) {
    await supabase.rpc("mark_order_in_progress", { p_order_id: item.order_id });
  }

  await writeHistory(supabase, {
    actorId: session.userId,
    entityType: "order_item",
    entityId: item.id,
    action: input.done ? "line_checked" : "line_unchecked",
    details: {
      description: item.description,
      dimension: item.dimension ?? item.description,
      quantity: item.quantity,
    },
  });

  refresh();
  return ok(input.done ? "Pozycja oznaczona jako wykonana." : "Cofnięto wykonanie pozycji.");
}

export async function deductStockForLineAction(input: {
  itemId: string;
}): Promise<ActionResult> {
  const { session, error } = await requireStaff();
  if (!session?.profile) {
    return error ?? fail("Brak sesji.");
  }

  const supabase = await createClient();
  const { data: item, error: itemError } = await supabase
    .from("order_items")
    .select("id, warehouse_item_id, description, dimension, quantity")
    .eq("id", input.itemId)
    .maybeSingle();

  if (itemError || !item) {
    return fail(polishError(itemError, "Nie znaleziono pozycji zamówienia."));
  }

  const dimension = itemDimension(item);
  let warehouseId = item.warehouse_item_id as string | null;

  if (!warehouseId && dimension) {
    const { data: matches } = await supabase
      .from("warehouse_items")
      .select("id, dimension, name")
      .or(`dimension.eq.${dimension},name.eq.${dimension}`)
      .limit(1);
    warehouseId = matches?.[0]?.id ?? null;
  }

  if (!warehouseId) {
    return fail("Tego wymiaru nie ma w magazynie.");
  }

  const { data: stock, error: stockError } = await supabase
    .from("warehouse_items")
    .select("id, name, dimension, quantity, unit")
    .eq("id", warehouseId)
    .maybeSingle();

  if (stockError || !stock) {
    return fail(polishError(stockError, "Nie znaleziono pozycji magazynowej."));
  }

  const nextQuantity = asNumber(stock.quantity) - asNumber(item.quantity, 1);
  if (nextQuantity < 0) {
    return fail("Za mało towaru w magazynie, żeby zdjąć tę ilość.");
  }

  const { error: updateError } = await supabase
    .from("warehouse_items")
    .update({ quantity: nextQuantity })
    .eq("id", warehouseId);

  if (updateError) {
    return fail(polishError(updateError, "Nie udało się zdjąć towaru ze stanu."));
  }

  await writeHistory(supabase, {
    actorId: session.userId,
    entityType: "warehouse_item",
    entityId: warehouseId,
    action: "stock_deducted",
    details: {
      name: stock.name,
      dimension: stock.dimension ?? stock.name,
      quantity: item.quantity,
      remaining: nextQuantity,
      order_item_id: item.id,
    },
  });

  refresh();
  return ok("Zdjęto towar ze stanu magazynowego.");
}

export async function completeOrderAction(orderId: string): Promise<ActionResult> {
  const { session, error } = await requireStaff();
  if (!session?.profile) {
    return error ?? fail("Brak sesji.");
  }

  const supabase = await createClient();
  const { error: rpcError } = await supabase.rpc("complete_order", {
    p_order_id: orderId,
  });

  if (rpcError) {
    return fail(polishError(rpcError, "Nie udało się oznaczyć zamówienia jako GOTOWE."));
  }

  refresh();
  return ok("Zamówienie oznaczone jako GOTOWE.");
}

type LineInput = {
  description: string;
  dimension: string;
  quantity: number;
  warehouseItemId: string | null;
};

function parseLines(raw: string): LineInput[] | null {
  try {
    const parsed = JSON.parse(raw) as LineInput[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return null;
    }
    return parsed
      .map((line) => ({
        description: String(line.description ?? "").trim(),
        dimension: String(line.dimension ?? line.description ?? "").trim(),
        quantity: asNumber(line.quantity, 1),
        warehouseItemId: line.warehouseItemId || null,
      }))
      .filter((line) => line.description && line.quantity > 0);
  } catch {
    return null;
  }
}

function nextOrderNumber() {
  const now = new Date();
  const stamp = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  })
    .format(now)
    .replaceAll("-", "")
    .replaceAll(" ", "")
    .replaceAll(":", "");
  return `ZAM-${stamp}`;
}

export async function saveOrderAction(formData: FormData): Promise<ActionResult> {
  const { session, error } = await requireStaff();
  if (!session?.profile) {
    return error ?? fail("Brak sesji.");
  }
  if (!canManageOrders(session.profile.role)) {
    return fail("Tylko kierownik może zapisywać zamówienia.");
  }

  const orderId = String(formData.get("orderId") ?? "").trim();
  const customerName = String(formData.get("customerName") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const priority = String(formData.get("priority") ?? "normalny") === "pilny" ? "pilny" : "normalny";
  const dueDate = String(formData.get("dueDate") ?? "").trim() || null;
  const lines = parseLines(String(formData.get("lines") ?? "[]"));

  if (!customerName) {
    return fail("Podaj nazwę klienta.");
  }
  if (!lines) {
    return fail("Dodaj co najmniej jedną pozycję zamówienia.");
  }

  const supabase = await createClient();

  if (orderId) {
    const { error: updateError } = await supabase
      .from("orders")
      .update({
        customer_name: customerName,
        notes: notes || null,
        priority,
        due_date: dueDate,
      })
      .eq("id", orderId);

    if (updateError) {
      return fail(polishError(updateError, "Nie udało się zapisać zamówienia."));
    }

    const { error: deleteError } = await supabase
      .from("order_items")
      .delete()
      .eq("order_id", orderId);

    if (deleteError) {
      return fail(polishError(deleteError, "Nie udało się zaktualizować pozycji."));
    }

    const { error: insertError } = await supabase.from("order_items").insert(
      lines.map((line) => ({
        order_id: orderId,
        description: line.description,
        dimension: line.dimension || line.description,
        quantity: line.quantity,
        warehouse_item_id: line.warehouseItemId,
        is_done: false,
      })),
    );

    if (insertError) {
      return fail(polishError(insertError, "Nie udało się zapisać pozycji zamówienia."));
    }

    await writeHistory(supabase, {
      actorId: session.userId,
      entityType: "order",
      entityId: orderId,
      action: "order_updated",
      details: { customer_name: customerName, priority, due_date: dueDate },
    });

    refresh();
    return ok("Zapisano zmiany w zamówieniu.");
  }

  const orderNumber = nextOrderNumber();
  const { data: created, error: insertError } = await supabase
    .from("orders")
    .insert({
      order_number: orderNumber,
      customer_name: customerName,
      notes: notes || null,
      priority,
      due_date: dueDate,
      status: "new",
      created_by: session.userId,
    })
    .select("id")
    .single();

  if (insertError || !created) {
    return fail(polishError(insertError, "Nie udało się dodać zamówienia."));
  }

  const { error: linesError } = await supabase.from("order_items").insert(
    lines.map((line) => ({
      order_id: created.id,
      description: line.description,
      dimension: line.dimension || line.description,
      quantity: line.quantity,
      warehouse_item_id: line.warehouseItemId,
    })),
  );

  if (linesError) {
    return fail(polishError(linesError, "Zamówienie powstało, ale nie zapisano pozycji."));
  }

  await writeHistory(supabase, {
    actorId: session.userId,
    entityType: "order",
    entityId: created.id,
    action: "order_created",
    details: { order_number: orderNumber, customer_name: customerName },
  });

  refresh();
  return ok("Dodano zamówienie.");
}

export async function duplicateOrderAction(orderId: string): Promise<ActionResult> {
  const { session, error } = await requireStaff();
  if (!session?.profile) {
    return error ?? fail("Brak sesji.");
  }
  if (!canManageOrders(session.profile.role)) {
    return fail("Tylko kierownik może duplikować zamówienia.");
  }

  const supabase = await createClient();
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select(
      "id, customer_name, notes, priority, due_date, order_items(description, dimension, quantity, warehouse_item_id)",
    )
    .eq("id", orderId)
    .maybeSingle();

  if (orderError || !order) {
    return fail(polishError(orderError, "Nie znaleziono zamówienia do skopiowania."));
  }

  const orderNumber = nextOrderNumber();
  const { data: created, error: insertError } = await supabase
    .from("orders")
    .insert({
      order_number: orderNumber,
      customer_name: order.customer_name,
      notes: order.notes,
      priority: order.priority === "pilny" ? "pilny" : "normalny",
      due_date: order.due_date,
      status: "new",
      created_by: session.userId,
    })
    .select("id")
    .single();

  if (insertError || !created) {
    return fail(polishError(insertError, "Nie udało się zduplikować zamówienia."));
  }

  const items = Array.isArray(order.order_items) ? order.order_items : [];
  if (items.length > 0) {
    const { error: linesError } = await supabase.from("order_items").insert(
      items.map((item) => ({
        order_id: created.id,
        description: item.description,
        dimension: item.dimension ?? item.description,
        quantity: item.quantity,
        warehouse_item_id: item.warehouse_item_id,
        is_done: false,
      })),
    );

    if (linesError) {
      return fail(polishError(linesError, "Kopia powstała, ale nie zapisano pozycji."));
    }
  }

  await writeHistory(supabase, {
    actorId: session.userId,
    entityType: "order",
    entityId: created.id,
    action: "order_duplicated",
    details: {
      source_order_id: orderId,
      order_number: orderNumber,
      customer_name: order.customer_name,
    },
  });

  refresh();
  return ok("Zduplikowano zamówienie dla klienta.");
}
