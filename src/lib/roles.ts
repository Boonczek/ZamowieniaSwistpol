export type UserRole = "manager" | "worker";

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
};

export function normalizeUserRole(value: unknown): UserRole | null {
  const role = String(value ?? "")
    .trim()
    .toLowerCase();

  if (role === "manager" || role === "worker") {
    return role;
  }

  return null;
}

export function isUserRole(value: string): value is UserRole {
  return normalizeUserRole(value) !== null;
}

export function roleLabel(role: UserRole): string {
  return role === "manager" ? "Kierownik" : "Pracownik / Wózkowy";
}

export function canManageOrders(role: UserRole): boolean {
  return role === "manager";
}

export function canEditWarehouseItems(role: UserRole): boolean {
  return role === "manager";
}

export function canAdjustStock(role: UserRole): boolean {
  return role === "manager" || role === "worker";
}

export function canCompleteOrderLines(role: UserRole): boolean {
  return role === "manager" || role === "worker";
}
