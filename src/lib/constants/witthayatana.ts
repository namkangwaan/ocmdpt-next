export const WITTHAYATANA_POSITIONS = [
  "ครู",
  "รองผู้อำนวยการสถานศึกษา",
  "ผู้อำนวยการสถานศึกษา",
  "ศึกษานิเทศก์",
  "รองผู้อำนวยการเขตพื้นที่การศึกษา",
  "ผู้อำนวยการเขตพื้นที่การศึกษา",
] as const;

export const WITTHAYATANA_STANDINGS = [
  "ไม่มีวิทยฐานะ",
  "ชำนาญการ",
  "ชำนาญการพิเศษ",
  "เชี่ยวชาญ",
  "เชี่ยวชาญพิเศษ",
] as const;

export interface WitthayatanaMasterItem {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface WitthayatanaLinkItem {
  positionId: string;
  standingId: string;
}

export interface WitthayatanaConfigData {
  positions: WitthayatanaMasterItem[];
  standings: WitthayatanaMasterItem[];
  links: WitthayatanaLinkItem[];
}

export function isWitthayatanaOrder(
  documentCategory?: string | null,
  orderType?: string | null,
): boolean {
  return (
    documentCategory === "ORDER" &&
    (orderType ?? "").trim() === "วิทยฐานะ"
  );
}

export function getPositionOptions(config: WitthayatanaConfigData | null): string[] {
  if (config && config.positions.length > 0) {
    return config.positions.map((p) => p.name);
  }
  return [...WITTHAYATANA_POSITIONS];
}

export function getAllowedStandingsForPosition(
  config: WitthayatanaConfigData | null,
  positionName: string,
): string[] {
  if (!config || config.standings.length === 0) {
    return [...WITTHAYATANA_STANDINGS];
  }
  const pos = config.positions.find((p) => p.name === positionName);
  if (!pos) {
    return config.standings.map((s) => s.name);
  }
  const linkedIds = new Set(
    config.links.filter((l) => l.positionId === pos.id).map((l) => l.standingId),
  );
  if (linkedIds.size === 0) {
    return config.standings.map((s) => s.name);
  }
  return config.standings.filter((s) => linkedIds.has(s.id)).map((s) => s.name);
}

/** Returns ว.9/2564, ว.10/2564, ว.11/2564, or ว.12/2564 for Witthayatana positions. */
export function getWitthayatanaCriteriaCircular(positionTitle: string): string {
  switch (positionTitle.trim()) {
    case "ครู":
      return "ว.9/2564";
    case "รองผู้อำนวยการสถานศึกษา":
    case "ผู้อำนวยการสถานศึกษา":
      return "ว.10/2564";
    case "ศึกษานิเทศก์":
      return "ว.11/2564";
    case "รองผู้อำนวยการเขตพื้นที่การศึกษา":
    case "รองผู้อำนวยการสำนักงานเขตพื้นที่การศึกษา":
    case "ผู้อำนวยการเขตพื้นที่การศึกษา":
    case "ผู้อำนวยการสำนักงานเขตพื้นที่การศึกษา":
      return "ว.12/2564";
    default:
      return "";
  }
}
