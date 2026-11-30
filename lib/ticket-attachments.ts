import type { TicketPriority } from "./ticket-priority";

export type TicketAttachmentItem = {
  name: string;
  url: string;
  size: number;
  type: string;
};

const ATTACHMENTS_BLOCK_REGEX = /<!-- ATTACHMENTS_DATA:([\s\S]*?)-->/;

export function formatTicketDescriptionWithMetadata(
  priority: TicketPriority,
  description: string,
  attachments: TicketAttachmentItem[] = []
): string {
  const cleanDesc = description
    .replace(/^\[(LOW|MEDIUM|HIGH|URGENT)\]\s*/i, "")
    .replace(ATTACHMENTS_BLOCK_REGEX, "")
    .trim();

  let result = `[${priority.toUpperCase()}]\n${cleanDesc}`;

  if (attachments.length > 0) {
    const jsonStr = JSON.stringify(attachments);
    result += `\n\n<!-- ATTACHMENTS_DATA:${jsonStr}-->`;
  }

  return result;
}

export function formatProgressNoteWithAttachments(
  note: string,
  attachments: TicketAttachmentItem[] = []
): string {
  const cleanNote = note.replace(ATTACHMENTS_BLOCK_REGEX, "").trim();
  if (attachments.length === 0) {
    return cleanNote;
  }
  const jsonStr = JSON.stringify(attachments);
  return `${cleanNote}\n\n<!-- ATTACHMENTS_DATA:${jsonStr}-->`;
}

export function parseTicketAttachments(
  description?: string | null
): { attachments: TicketAttachmentItem[]; cleanDescription: string } {
  if (!description) {
    return { attachments: [], cleanDescription: "" };
  }

  let attachments: TicketAttachmentItem[] = [];
  let cleanDesc = description;

  const match = description.match(ATTACHMENTS_BLOCK_REGEX);
  if (match) {
    try {
      attachments = JSON.parse(match[1]);
    } catch (e) {
      console.error("Failed to parse attachments JSON:", e);
    }
    cleanDesc = cleanDesc.replace(ATTACHMENTS_BLOCK_REGEX, "").trim();
  }

  // Bersihkan juga tag prioritas [LOW], dll. jika ada
  cleanDesc = cleanDesc.replace(/^\[(LOW|MEDIUM|HIGH|URGENT)\]\s*/i, "").trim();

  return { attachments, cleanDescription: cleanDesc };
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}
