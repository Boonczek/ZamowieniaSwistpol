import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export async function writeHistory(
  supabase: SupabaseClient,
  input: {
    actorId: string;
    entityType: string;
    entityId?: string | null;
    action: string;
    details?: Record<string, unknown>;
  },
) {
  await supabase.from("change_history").insert({
    actor_id: input.actorId,
    entity_type: input.entityType,
    entity_id: input.entityId ?? null,
    action: input.action,
    details: input.details ?? {},
  });
}
