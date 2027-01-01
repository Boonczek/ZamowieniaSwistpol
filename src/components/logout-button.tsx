import { LogOut } from "lucide-react";
import { logoutAction } from "@/app/login/actions";

export function LogoutButton() {
  return (
    <form action={logoutAction}>
      <button
        type="submit"
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border-2 border-accent bg-header px-4 text-base font-bold text-header-text"
      >
        <LogOut aria-hidden="true" className="size-5" />
        Wyloguj
      </button>
    </form>
  );
}
