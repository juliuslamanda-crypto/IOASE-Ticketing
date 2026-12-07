export type TicketPriority = "low" | "medium" | "high" | "urgent";

export const priorityConfig: Record<
  TicketPriority,
  { label: string; badgeClass: string; borderClass: string; dotClass: string }
> = {
  low: {
    label: "Low",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    borderClass: "border-slate-300",
    dotClass: "bg-slate-400",
  },
  medium: {
    label: "Medium",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    borderClass: "border-blue-400",
    dotClass: "bg-blue-500",
  },
  high: {
    label: "High",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    borderClass: "border-amber-400",
    dotClass: "bg-amber-500",
  },
  urgent: {
    label: "Urgent",
    badgeClass: "bg-red-100 text-red-700 border-red-300 font-bold animate-pulse",
    borderClass: "border-red-500",
    dotClass: "bg-red-600",
  },
};

const PRIORITY_TAG_REGEX = /^\[(LOW|MEDIUM|HIGH|URGENT)\]\s*/i;

export function parseTicketPriority(
  rawPriority?: string | null,
  description?: string | null
): { priority: TicketPriority; cleanDescription: string } {
  if (
    rawPriority &&
    ["low", "medium", "high", "urgent"].includes(rawPriority.toLowerCase())
  ) {
    return {
      priority: rawPriority.toLowerCase() as TicketPriority,
      cleanDescription: description
        ? description.replace(PRIORITY_TAG_REGEX, "")
        : "",
    };
  }

  if (description) {
    const match = description.match(PRIORITY_TAG_REGEX);
    if (match) {
      const tag = match[1].toLowerCase() as TicketPriority;
      return {
        priority: tag,
        cleanDescription: description.replace(PRIORITY_TAG_REGEX, ""),
      };
    }
  }

  return {
    priority: "medium",
    cleanDescription: description ?? "",
  };
}

export function formatTicketDescriptionWithPriority(
  priority: TicketPriority,
  description: string
): string {
  const clean = description.replace(PRIORITY_TAG_REGEX, "").trim();
  return `[${priority.toUpperCase()}]\n${clean}`;
}

export function sortTicketsWithUrgentFirst<
  T extends { priority?: TicketPriority; status: string; created_at: string }
>(tickets: T[]): T[] {
  return [...tickets].sort((a, b) => {
    const aUrgentActive =
      a.priority === "urgent" && a.status !== "resolved" && a.status !== "closed";
    const bUrgentActive =
      b.priority === "urgent" && b.status !== "resolved" && b.status !== "closed";

    if (aUrgentActive && !bUrgentActive) return -1;
    if (!aUrgentActive && bUrgentActive) return 1;

    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}
