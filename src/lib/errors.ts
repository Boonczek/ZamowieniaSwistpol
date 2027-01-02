export function polishError(error: unknown, fallback: string): string {
  const message =
    typeof error === "string"
      ? error
      : error && typeof error === "object" && "message" in error
        ? String((error as { message: unknown }).message)
        : "";

  const normalized = message.toLowerCase();

  if (!normalized) {
    return fallback;
  }

  if (
    normalized.includes("jwt") ||
    normalized.includes("not authenticated") ||
    normalized.includes("invalid claim")
  ) {
    return "Sesja wygasła. Zaloguj się ponownie.";
  }

  if (
    normalized.includes("row-level security") ||
    normalized.includes("permission denied") ||
    normalized.includes("brak uprawnień")
  ) {
    return "Brak uprawnień do tej operacji.";
  }

  if (
    normalized.includes("duplicate key") ||
    normalized.includes("unique")
  ) {
    return "Taki numer zamówienia albo pozycja już istnieje.";
  }

  if (
    normalized.includes("column") &&
    (normalized.includes("does not exist") || normalized.includes("priority") || normalized.includes("min_threshold") || normalized.includes("dimension"))
  ) {
    return "Brakuje nowych kolumn w bazie. Uruchom migrację SQL w Supabase.";
  }

  if (
    normalized.includes("could not find the function") ||
    normalized.includes("mark_order_in_progress") ||
    normalized.includes("complete_order") ||
    normalized.includes("get_my_profile")
  ) {
    return "Brakuje funkcji w bazie. Uruchom migrację SQL w Supabase.";
  }

  if (normalized.includes("infinite recursion")) {
    return "Polityka RLS tabeli profiles jest zapętlona. Uruchom poprawkę SQL.";
  }

  if (normalized.includes("nie wszystkie pozycje")) {
    return "Nie wszystkie pozycje są wykonane.";
  }

  if (normalized.includes("nie może być ujemny")) {
    return "Stan magazynowy nie może być ujemny.";
  }

  if (normalized.includes("failed to fetch") || normalized.includes("network")) {
    return "Brak połączenia. Sprawdź internet i spróbuj ponownie.";
  }

  if (/[ąćęłńóśźż]/i.test(message) || message.startsWith("Nie ") || message.startsWith("Brak")) {
    return message;
  }

  return fallback;
}
