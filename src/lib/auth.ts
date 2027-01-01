import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { isUserRole, type Profile } from "@/lib/roles";

export type SessionProfile = {
  userId: string;
  email: string;
  profile: Profile | null;
};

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

  const { data } = await supabase
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  const profile =
    data && isUserRole(data.role)
      ? {
          id: data.id,
          email: data.email,
          full_name: data.full_name,
          role: data.role,
        }
      : null;

  return {
    userId: user.id,
    email: user.email ?? "",
    profile,
  };
});

export async function requireSessionProfile(): Promise<SessionProfile> {
  const session = await getSessionProfile();

  if (!session) {
    redirect("/login");
  }

  return session;
}
