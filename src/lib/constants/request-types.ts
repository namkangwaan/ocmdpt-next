export const PILOT_REQUEST_TYPES = [
  "คำขอโอน",
  "คำขอบรรจุกลับเข้ารับราชการ",
  "คำขอแก้ไขวัน เดือน ปี เกิด",
  "คำขอหารือ",
] as const;

export type PilotRequestType = (typeof PILOT_REQUEST_TYPES)[number];

const SORTED_BY_LENGTH = [...PILOT_REQUEST_TYPES].sort((a, b) => b.length - a.length);

export function isPilotRequestType(value?: string | null): value is PilotRequestType {
  if (!value) return false;
  return (PILOT_REQUEST_TYPES as readonly string[]).includes(value.trim());
}

/**
 * Applies a selected request type to the subject string while preserving any
 * extra user-typed details after the prefix.
 */
export function applyRequestTypeToSubject(currentSubject: string, selectedType: string): string {
  const trimmedStart = currentSubject.trimStart();
  if (!trimmedStart.trim()) {
    return selectedType;
  }

  for (const prefix of SORTED_BY_LENGTH) {
    if (trimmedStart.startsWith(prefix)) {
      const rest = trimmedStart.slice(prefix.length);
      return `${selectedType}${rest}`;
    }
  }

  return `${selectedType} ${trimmedStart.trim()}`;
}
