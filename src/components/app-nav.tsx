"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, ScrollText, Warehouse } from "lucide-react";

const tabs = [
  {
    href: "/zamowienia",
    label: "Bieżące zamówienia",
    shortLabel: "Zamówienia",
    icon: ClipboardList,
  },
  {
    href: "/magazyn",
    label: "Stan magazynowy",
    shortLabel: "Magazyn",
    icon: Warehouse,
  },
  {
    href: "/historia",
    label: "Historia zmian",
    shortLabel: "Historia",
    icon: ScrollText,
  },
] as const;

export function AppNav() {
  const pathname = usePathname();

  return (
    <>
      <nav
        aria-label="Główne sekcje"
        className="hidden border-b-2 border-line bg-surface md:block"
      >
        <ul className="mx-auto flex max-w-6xl gap-2 px-4 py-3">
          {tabs.map((tab) => {
            const active = pathname === tab.href;
            const Icon = tab.icon;

            return (
              <li key={tab.href} className="flex-1">
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-14 items-center justify-center gap-3 rounded-md border-2 px-4 text-lg font-bold ${
                    active
                      ? "border-line bg-accent text-accent-ink"
                      : "border-line bg-surface text-foreground"
                  }`}
                >
                  <Icon aria-hidden="true" className="size-6" />
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <nav
        aria-label="Główne sekcje"
        className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid grid-cols-3">
          {tabs.map((tab) => {
            const active = pathname === tab.href;
            const Icon = tab.icon;

            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 px-2 py-2 text-sm font-bold ${
                    active ? "bg-accent text-accent-ink" : "bg-surface text-foreground"
                  }`}
                >
                  <Icon aria-hidden="true" className="size-7" />
                  {tab.shortLabel}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
