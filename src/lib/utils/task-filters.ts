import type { DocumentCategory } from "@/types/enums";

export type CategoryFilter = "ALL" | DocumentCategory;

export interface OrderTypeOption {
  name: string;
  count: number;
  isWitthayatana: boolean;
}

export function normalizeDocumentCategory(
  category?: string | null,
): DocumentCategory {
  const normalized = category?.trim().toUpperCase();
  if (normalized) {
    return normalized;
  }
  return "ORDER";
}

export function countByDocumentCategory(
  orders: ReadonlyArray<{ documentCategory?: string | null }>,
): Record<string, number> {
  const counts: Record<string, number> = {
    ALL: orders.length,
    ORDER: 0,
    REQUEST: 0,
    MEETING_MINUTES: 0,
    OTHER: 0,
  };
  for (const order of orders) {
    const key = normalizeDocumentCategory(order.documentCategory);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

export function buildOrderTypeOptions(
  orders: ReadonlyArray<{ orderType?: string | null }>,
): OrderTypeOption[] {
  const counts = new Map<string, number>();
  for (const order of orders) {
    const typeName = order.orderType?.trim();
    if (!typeName) continue;
    counts.set(typeName, (counts.get(typeName) ?? 0) + 1);
  }
  const items = Array.from(counts.entries()).map(([name, count]) => ({
    name,
    count,
    isWitthayatana: name === "วิทยฐานะ",
  }));
  items.sort((a, b) => {
    if (a.isWitthayatana && !b.isWitthayatana) return -1;
    if (!a.isWitthayatana && b.isWitthayatana) return 1;
    if (b.count !== a.count) return b.count - a.count;
    return a.name.localeCompare(b.name, "th");
  });
  return items;
}

export function matchesTaskFilters(
  order: { documentCategory?: string | null; orderType?: string | null },
  categoryFilter: CategoryFilter,
  orderTypeFilter: string,
): boolean {
  if (
    categoryFilter !== "ALL" &&
    normalizeDocumentCategory(order.documentCategory) !== categoryFilter
  ) {
    return false;
  }
  const showOrderTypeBar =
    categoryFilter === "ALL" || categoryFilter === "ORDER";
  if (
    showOrderTypeBar &&
    orderTypeFilter !== "ALL" &&
    (order.orderType ?? "").trim() !== orderTypeFilter
  ) {
    return false;
  }
  return true;
}
