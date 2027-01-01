export type UserRole = "manager" | "worker";

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
};

export function isUserRole(value: string): value is UserRole {
  return value === "manager" || value === "worker";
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
