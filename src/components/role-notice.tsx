import { roleLabel, type UserRole } from "@/lib/roles";

export function RoleNotice({
  role,
  managerText,
  workerText,
}: {
  role: UserRole;
  managerText: string;
  workerText: string;
}) {
  return (
    <p className="mb-5 rounded-md border-2 border-line bg-surface px-4 py-3 text-base font-semibold">
      Rola: {roleLabel(role)}. {role === "manager" ? managerText : workerText}
    </p>
  );
}
