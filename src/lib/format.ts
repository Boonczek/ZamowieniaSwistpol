const WARSAW = "Europe/Warsaw";

function warsawParts(date: Date) {
  const parts = new Intl.DateTimeFormat("pl-PL", {
    timeZone: WARSAW,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
  };
}

function dayKey(date: Date): string {
  const parts = warsawParts(date);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function formatRelativeTimestamp(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "nieznana data";
  }

  const parts = warsawParts(date);
  const time = `${parts.hour}:${parts.minute}`;
  const today = dayKey(now);
  const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterday = dayKey(yesterdayDate);
  const key = dayKey(date);

  if (key === today) {
    return `dzisiaj o ${time}`;
  }

  if (key === yesterday) {
    return `wczoraj o ${time}`;
  }

  return `${parts.day}.${parts.month}.${parts.year} o ${time}`;
}

export function formatDueDate(value: string | null): string {
  if (!value) {
    return "bez terminu";
  }

  const [year, month, day] = value.split("-");
  if (!year || !month || !day) {
    return value;
  }

  return `${day}.${month}.${year}`;
}

export function formatQuantity(value: number): string {
  return new Intl.NumberFormat("pl-PL", {
    maximumFractionDigits: 3,
  }).format(value);
}

export function statusLabel(status: string): string {
  switch (status) {
    case "new":
      return "Nowe";
    case "in_progress":
      return "W toku";
    case "completed":
      return "GOTOWE";
    case "cancelled":
      return "Anulowane";
    default:
      return status;
  }
}

export function priorityLabel(priority: string): string {
  return priority === "pilny" ? "Pilne" : "Normalne";
}

export function actionLabel(action: string): string {
  switch (action) {
    case "order_created":
      return "Dodano zamówienie";
    case "order_updated":
      return "Zmieniono zamówienie";
    case "order_duplicated":
      return "Zduplikowano zamówienie";
    case "order_completed":
      return "Oznaczono zamówienie jako GOTOWE";
    case "line_checked":
      return "Oznaczono pozycję jako wykonaną";
    case "line_unchecked":
      return "Cofnięto wykonanie pozycji";
    case "stock_adjusted":
      return "Zmieniono stan magazynowy";
    case "stock_set":
      return "Ustawiono stan magazynowy";
    case "stock_deducted":
      return "Zdjęto ze stanu magazynowego";
    case "warehouse_created":
      return "Dodano pozycję magazynową";
    case "warehouse_updated":
      return "Zmieniono pozycję magazynową";
    default:
      return action;
  }
}

export function historyCategory(entityType: string): "orders" | "warehouse" | "other" {
  if (entityType === "order" || entityType === "order_item") {
    return "orders";
  }
  if (entityType === "warehouse_item") {
    return "warehouse";
  }
  return "other";
}
