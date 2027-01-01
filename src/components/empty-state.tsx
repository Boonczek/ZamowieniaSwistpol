import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <section className="rounded-lg border-2 border-line bg-surface p-6 shadow-[6px_6px_0_0_#111111]">
      <div className="mb-4 flex size-14 items-center justify-center rounded-md border-2 border-line bg-accent">
        <Icon aria-hidden="true" className="size-8" />
      </div>
      <h2 className="text-2xl font-black">{title}</h2>
      <p className="mt-3 text-lg font-medium text-muted">{description}</p>
    </section>
  );
}
