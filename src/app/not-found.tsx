import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-8">
      <section className="w-full max-w-lg rounded-lg border-2 border-line bg-surface p-6 shadow-[6px_6px_0_0_#111111]">
        <h1 className="text-3xl font-black">Nie znaleziono strony</h1>
        <p className="mt-3 text-lg font-medium text-muted">
          Ten adres nie istnieje w aplikacji magazynu Świstpol.
        </p>
        <Link
          href="/zamowienia"
          className="mt-6 inline-flex min-h-12 items-center justify-center rounded-md border-2 border-line bg-accent px-5 text-lg font-bold text-accent-ink"
        >
          Wróć do zamówień
        </Link>
      </section>
    </main>
  );
}
