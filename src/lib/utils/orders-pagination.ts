export interface OrdersPaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PageRange {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  start: number;
  end: number;
}

export type PageWindowItem = number | "ellipsis";

export interface OrdersQueryOptions {
  search?: string;
  committedStatuses?: string[];
  hasExplicitStatusFilter?: boolean;
  documentCategories?: string[];
  orderTypes?: string[];
  unitIds?: string[];
  from?: string;
  to?: string;
  groupId?: string;
  isAgency?: boolean;
  agencyHideCompleted?: boolean;
  page?: number;
  pageSize?: number;
  all?: boolean;
}

export const ORDER_PAGE_SIZE_OPTIONS = [12, 24, 48, 100] as const;
export const DEFAULT_ORDER_PAGE_SIZE = 24;

/**
 * Returns true if the current status filter targets committed orders
 * (either no filter is active or at least one non-ORDER_DRAFT status is selected).
 */
export function hasCommittedStatusSelection(statusFilters: readonly string[]): boolean {
  if (statusFilters.length === 0) return true;
  return statusFilters.some((s) => s !== "ORDER_DRAFT");
}

/**
 * Calculates 1-based display range (start..end) and clamped page metadata.
 */
export function calculatePageRange(
  page: number,
  pageSize: number,
  total: number,
): PageRange {
  const safeTotal = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
  const safePageSize =
    Number.isFinite(pageSize) && pageSize > 0
      ? Math.floor(pageSize)
      : DEFAULT_ORDER_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(safeTotal / safePageSize));
  const rawPage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
  const safePage = Math.min(rawPage, totalPages);

  if (safeTotal === 0) {
    return {
      page: 1,
      pageSize: safePageSize,
      total: 0,
      totalPages: 1,
      start: 0,
      end: 0,
    };
  }

  const start = (safePage - 1) * safePageSize + 1;
  const end = Math.min(safePage * safePageSize, safeTotal);

  return {
    page: safePage,
    pageSize: safePageSize,
    total: safeTotal,
    totalPages,
    start,
    end,
  };
}

/**
 * Generates compact page-window items with "ellipsis" for large page counts.
 * Never emits an ellipsis for a single skipped page (e.g. [1, "ellipsis", 3] -> [1, 2, 3]).
 */
export function getPageWindow(
  currentPage: number,
  totalPages: number,
  maxVisible = 5,
): PageWindowItem[] {
  const safeTotalPages =
    Number.isFinite(totalPages) && totalPages >= 1 ? Math.floor(totalPages) : 1;
  if (safeTotalPages === 1) return [1];

  const safeCurrent = Math.min(
    Math.max(1, Number.isFinite(currentPage) ? Math.floor(currentPage) : 1),
    safeTotalPages,
  );
  const safeMax = Math.max(3, Math.floor(maxVisible));

  if (safeTotalPages <= safeMax + 2) {
    return Array.from({ length: safeTotalPages }, (_, idx) => idx + 1);
  }

  const desiredInnerCount = Math.max(1, safeMax - 2);
  const sideCount = Math.floor((desiredInnerCount - 1) / 2);
  let windowStart = Math.max(2, safeCurrent - sideCount);
  let windowEnd = Math.min(safeTotalPages - 1, safeCurrent + sideCount);

  if (windowEnd - windowStart + 1 < desiredInnerCount) {
    if (windowStart === 2) {
      windowEnd = Math.min(safeTotalPages - 1, windowStart + desiredInnerCount - 1);
    } else if (windowEnd === safeTotalPages - 1) {
      windowStart = Math.max(2, windowEnd - desiredInnerCount + 1);
    }
  }

  const items: PageWindowItem[] = [1];

  if (windowStart === 3) {
    items.push(2);
  } else if (windowStart > 3) {
    items.push("ellipsis");
  }

  for (let p = windowStart; p <= windowEnd; p += 1) {
    items.push(p);
  }

  if (windowEnd === safeTotalPages - 2) {
    items.push(safeTotalPages - 1);
  } else if (windowEnd < safeTotalPages - 2) {
    items.push("ellipsis");
  }

  items.push(safeTotalPages);
  return items;
}

/**
 * Returns true when AGENCY default completed-order hiding (`excludeStatus=PROPOSED`) applies.
 */
export function shouldHideAgencyProposed(
  isAgency: boolean,
  agencyHideCompleted: boolean,
  statusFilterCount: number,
): boolean {
  return Boolean(isAgency && agencyHideCompleted && statusFilterCount === 0);
}

/**
 * Client-side fallback filter to exclude PROPOSED orders when AGENCY auto-hide is active.
 */
export function filterAgencyActiveOrders<T extends { status: string }>(
  orders: T[],
  hideProposed: boolean,
): T[] {
  if (!hideProposed) return orders;
  return orders.filter((order) => order.status !== "PROPOSED");
}

/**
 * Builds query parameters for `/api/orders`, including AGENCY default filter and pagination.
 */
export function buildOrdersQueryParams(options: OrdersQueryOptions): URLSearchParams {
  const params = new URLSearchParams();

  if (options.search) params.set("search", options.search);

  const committedStatuses = options.committedStatuses ?? [];
  for (const status of committedStatuses) params.append("status", status);
  for (const cat of options.documentCategories ?? []) params.append("documentCategory", cat);
  for (const ot of options.orderTypes ?? []) params.append("orderType", ot);
  for (const unitId of options.unitIds ?? []) params.append("unitId", unitId);
  if (options.from) params.set("from", options.from);
  if (options.to) params.set("to", options.to);
  if (options.groupId) params.set("groupId", options.groupId);

  const hasExplicitStatus =
    options.hasExplicitStatusFilter ?? committedStatuses.length > 0;
  if (options.isAgency && options.agencyHideCompleted && !hasExplicitStatus) {
    params.set("excludeStatus", "PROPOSED");
  }

  if (options.all) {
    params.set("all", "true");
  } else {
    const page =
      options.page && Number.isFinite(options.page) && options.page >= 1
        ? Math.floor(options.page)
        : 1;
    const pageSize =
      options.pageSize && Number.isFinite(options.pageSize) && options.pageSize >= 1
        ? Math.floor(options.pageSize)
        : DEFAULT_ORDER_PAGE_SIZE;
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));
  }

  return params;
}

/**
 * Resolves paginated items and pagination metadata, with a client-side slice fallback
 * if the API response does not include `pagination`.
 */
export function resolveOrdersPagination<T>(
  items: T[],
  serverPagination: Partial<OrdersPaginationMeta> | null | undefined,
  requestedPage: number,
  requestedPageSize: number,
): { items: T[]; pagination: OrdersPaginationMeta } {
  if (
    serverPagination &&
    typeof serverPagination.total === "number" &&
    Number.isFinite(serverPagination.total) &&
    serverPagination.total >= 0
  ) {
    const pageSize =
      typeof serverPagination.pageSize === "number" && serverPagination.pageSize > 0
        ? Math.floor(serverPagination.pageSize)
        : requestedPageSize;
    const total = Math.floor(serverPagination.total);
    const totalPages =
      typeof serverPagination.totalPages === "number" && serverPagination.totalPages >= 1
        ? Math.floor(serverPagination.totalPages)
        : Math.max(1, Math.ceil(total / pageSize));
    const page =
      typeof serverPagination.page === "number" && serverPagination.page >= 1
        ? Math.min(Math.floor(serverPagination.page), totalPages)
        : Math.min(Math.max(1, requestedPage), totalPages);

    return {
      items,
      pagination: { page, pageSize, total, totalPages },
    };
  }

  const range = calculatePageRange(requestedPage, requestedPageSize, items.length);
  const sliceStart = (range.page - 1) * range.pageSize;
  const sliceEnd = sliceStart + range.pageSize;

  return {
    items: items.slice(sliceStart, sliceEnd),
    pagination: {
      page: range.page,
      pageSize: range.pageSize,
      total: range.total,
      totalPages: range.totalPages,
    },
  };
}
