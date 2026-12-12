import { formatThaiDate } from "@/lib/utils/thai-date";

export type TimelineEventItem = {
  id: string;
  action: string;
  note?: string | null;
  createdAt: string | Date;
  actorName: string;
};

export function ReviewTimeline({ events }: { events: TimelineEventItem[] }) {
  if (events.length === 0) {
    return <p className="text-sm text-muted-foreground">ยังไม่มีรายการบนไทม์ไลน์</p>;
  }

  return (
    <ol aria-label="ไทม์ไลน์การดำเนินการ" className="flex flex-col gap-3">
      {events.map((event) => (
        <li key={event.id} className="border-l-2 border-border pl-3.5">
          <p className="text-sm font-medium text-foreground">{event.action}</p>
          <p className="text-xs text-muted-foreground">
            {event.actorName} ·{" "}
            {formatThaiDate(
              event.createdAt instanceof Date ? event.createdAt.toISOString() : event.createdAt,
            )}
          </p>
          {event.note != null && event.note !== "" && (
            <p className="mt-1 rounded-md border border-border bg-paper px-2.5 py-1.5 text-xs text-foreground">
              {event.note}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
