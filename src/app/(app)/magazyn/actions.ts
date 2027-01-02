"use server";

import { revalidatePath } from "next/cache";
import { requireSessionProfile } from "@/lib/auth";
import { polishError } from "@/lib/errors";
import { writeHistory } from "@/lib/history";
import { canAdjustStock, canEditWarehouseItems } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { asNumber, type ActionResult } from "@/lib/types";

function fail(message: string): ActionResult {
  return { ok: false, message };
}

function ok(message: string): ActionResult {
  return { ok: true, message };
}

function refresh() {
  revalidatePath("/magazyn");
  revalidatePath("/historia");
  revalidatePath("/zamowienia");
}

export async function adjustStockAction(input: {
  itemId: string;
  delta: number;
}): Promise<ActionResult & { quantity?: number }> {
  const session = await requireSessionProfile();
  if (!session.profile) {
    return fail("Brak profilu. Poproś kierownika o rolę.");
  }
  if (!canAdjustStock(session.profile.role)) {
    return fail("Brak uprawnień do zmiany stanu.");
  }

  const delta = asNumber(input.delta);
  if (!delta) {
    return fail("Podaj zmianę ilości.");
  }

  const supabase = await createClient();
  const { data: item, error: loadError } = await supabase
    .from("warehouse_items")
    .select("id, name, dimension, quantity, unit")
    .eq("id", input.itemId)
    .maybeSingle();

  if (loadError || !item) {
    return fail(polishError(loadError, "Nie znaleziono pozycji magazynowej."));
  }

  const nextQuantity = asNumber(item.quantity) + delta;
  if (nextQuantity < 0) {
    return fail("Stan magazynowy nie może być ujemny.");
  }

  const { error: updateError } = await supabase
    .from("warehouse_items")
    .update({ quantity: nextQuantity })
    .eq("id", input.itemId);

  if (updateError) {
    return fail(polishError(updateError, "Nie udało się zmienić stanu magazynowego."));
  }

  await writeHistory(supabase, {
    actorId: session.userId,
    entityType: "warehouse_item",
    entityId: item.id,
    action: "stock_adjusted",
    details: {
      name: item.name,
      dimension: item.dimension ?? item.name,
      delta,
      quantity: nextQuantity,
    },
  });

  refresh();
  return { ok: true, message: "Zapisano stan magazynowy.", quantity: nextQuantity };
}

export async function setStockAction(input: {
  itemId: string;
  quantity: number;
}): Promise<ActionResult & { quantity?: number }> {
  const session = await requireSessionProfile();
  if (!session.profile) {
    return fail("Brak profilu. Poproś kierownika o rolę.");
  }
  if (!canAdjustStock(session.profile.role)) {
    return fail("Brak uprawnień do zmiany stanu.");
  }

  const quantity = asNumber(input.quantity);
  if (quantity < 0) {
    return fail("Stan magazynowy nie może być ujemny.");
  }

  const supabase = await createClient();
  const { data: item, error: loadError } = await supabase
    .from("warehouse_items")
    .select("id, name, dimension, quantity")
    .eq("id", input.itemId)
    .maybeSingle();

  if (loadError || !item) {
    return fail(polishError(loadError, "Nie znaleziono pozycji magazynowej."));
  }

  const { error: updateError } = await supabase
    .from("warehouse_items")
    .update({ quantity })
    .eq("id", input.itemId);

  if (updateError) {
    return fail(polishError(updateError, "Nie udało się ustawić stanu magazynowego."));
  }

  await writeHistory(supabase, {
    actorId: session.userId,
    entityType: "warehouse_item",
    entityId: item.id,
    action: "stock_set",
    details: {
      name: item.name,
      dimension: item.dimension ?? item.name,
      previous: asNumber(item.quantity),
      quantity,
    },
  });

  refresh();
  return { ok: true, message: "Ustawiono dokładny stan magazynowy.", quantity };
}

export async function saveWarehouseItemAction(formData: FormData): Promise<ActionResult> {
  const session = await requireSessionProfile();
  if (!session.profile) {
    return fail("Brak profilu. Poproś kierownika o rolę.");
  }
  if (!canEditWarehouseItems(session.profile.role)) {
    return fail("Tylko kierownik może edytować kartotekę.");
  }

  const itemId = String(formData.get("itemId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const dimension = String(formData.get("dimension") ?? "").trim() || name;
  const unit = String(formData.get("unit") ?? "szt").trim() || "szt";
  const quantity = asNumber(formData.get("quantity"));
  const minThreshold = asNumber(formData.get("minThreshold"));
  const location = String(formData.get("location") ?? "").trim() || null;

  if (!name) {
    return fail("Podaj nazwę albo wymiar drewna.");
  }
  if (quantity < 0 || minThreshold < 0) {
    return fail("Ilość i próg nie mogą być ujemne.");
  }

  const supabase = await createClient();
  const payload = {
    name,
    dimension,
    unit,
    quantity,
    min_threshold: minThreshold,
    location,
  };

  if (itemId) {
    const { error } = await supabase.from("warehouse_items").update(payload).eq("id", itemId);
    if (error) {
      return fail(polishError(error, "Nie udało się zapisać pozycji magazynowej."));
    }
    await writeHistory(supabase, {
      actorId: session.userId,
      entityType: "warehouse_item",
      entityId: itemId,
      action: "warehouse_updated",
      details: { name, dimension, quantity, min_threshold: minThreshold },
    });
    refresh();
    return ok("Zapisano pozycję magazynową.");
  }

  const { data, error } = await supabase
    .from("warehouse_items")
    .insert(payload)
    .select("id")
    .single();

  if (error || !data) {
    return fail(polishError(error, "Nie udało się dodać pozycji magazynowej."));
  }

  await writeHistory(supabase, {
    actorId: session.userId,
    entityType: "warehouse_item",
    entityId: data.id,
    action: "warehouse_created",
    details: { name, dimension, quantity, min_threshold: minThreshold },
  });

  refresh();
  return ok("Dodano pozycję magazynową.");
}
