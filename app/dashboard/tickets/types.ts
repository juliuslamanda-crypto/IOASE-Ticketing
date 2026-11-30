
export type TicketListItem = {
  id: string;
  ticket_number: string;
  subject: string;
  status: string;
  creator_name: string;
  handler_name: string | null;
  created_at: string;
  queue_position?: number | null;
  priority?: "low" | "medium" | "high" | "urgent";
};
