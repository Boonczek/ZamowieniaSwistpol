import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { polishError } from "@/lib/errors";
import { normalizeUserRole, type Profile } from "@/lib/roles";

export type SessionProfile = {
  userId: string;
  email: string;
  profile: Profile | null;
  profileError: string | null;
};

function mapProfile(row: {
  id?: unknown;
  email?: unknown;
  full_name?: unknown;
  role?: unknown;
} | null): Profile | null {
  if (!row) {
    return null;
  }

  const role = normalizeUserRole(row.role);
  if (!role || !row.id) {
    return null;
  }

  return {
    id: String(row.id),
    email: String(row.email ?? ""),
    full_name: String(row.full_name ?? ""),
    role,
  };
}

export const getSessionProfile = cache(async (): Promise<SessionProfile | null> => {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const rpc = await supabase.rpc("get_my_profile");
  const rpcRow = Array.isArray(rpc.data) ? rpc.data[0] : rpc.data;
  const rpcProfile = mapProfile(
    rpcRow && typeof rpcRow === "object"
      ? (rpcRow as {
          id?: unknown;
          email?: unknown;
          full_name?: unknown;
          role?: unknown;
        })
      : null,
  );

  if (rpcProfile) {
    return {
      userId: user.id,
      email: user.email ?? "",
      profile: rpcProfile,
      profileError: null,
    };
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  const profile = mapProfile(data);
  const profileError =
    !profile && (rpc.error || error)
      ? polishError(
          rpc.error ?? error,
          "Nie udało się odczytać profilu. Uruchom poprawkę SQL dla tabeli profiles.",
        )
      : null;

  return {
    userId: user.id,
    email: user.email ?? "",
    profile,
    profileError,
  };
});

export async function requireSessionProfile(): Promise<SessionProfile> {
  const session = await getSessionProfile();

  if (!session) {
    redirect("/login");
  }

  return session;
}
