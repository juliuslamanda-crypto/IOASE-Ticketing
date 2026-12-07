"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { TicketAttachmentItem } from "@/lib/ticket-attachments";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".pdf",
  ".docx",
  ".xlsx",
  ".csv",
  ".txt",
  ".log",
];

export type UploadAttachmentResult =
  | { success: true; item: TicketAttachmentItem }
  | { success: false; message: string };

export async function uploadTicketAttachmentAction(
  formData: FormData
): Promise<UploadAttachmentResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, message: "Sesi login tidak ditemukan." };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile || !profile.is_active) {
      return { success: false, message: "Akun tidak aktif atau tidak valid." };
    }

    const file = formData.get("file");
    const prefix = String(formData.get("prefix") ?? "").trim();

    if (!(file instanceof File)) {
      return { success: false, message: "File lampiran tidak ditemukan." };
    }

    const ext = "." + (file.name.split(".").pop()?.toLowerCase() ?? "");
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return {
        success: false,
        message: `Format file "${file.name}" tidak diizinkan.`,
      };
    }

    if (file.size > MAX_FILE_SIZE) {
      return {
        success: false,
        message: `Ukuran file "${file.name}" melebihi batas 5 MB.`,
      };
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const folder = prefix ? `${prefix}_${user.id}` : user.id;
    const filePath = `${folder}/${Date.now()}_${safeName}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const admin = createAdminClient();
    const { error: uploadError } = await admin.storage
      .from("ticket-attachments")
      .upload(filePath, buffer, {
        contentType: file.type || "application/octet-stream",
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      return {
        success: false,
        message: `Gagal mengunggah file "${file.name}": ${uploadError.message}`,
      };
    }

    const { data: publicUrlData } = admin.storage
      .from("ticket-attachments")
      .getPublicUrl(filePath);

    return {
      success: true,
      item: {
        name: file.name,
        url: publicUrlData.publicUrl,
        size: file.size,
        type: file.type || `application/${ext.slice(1) || "octet-stream"}`,
      },
    };
  } catch (error) {
    console.error("uploadTicketAttachmentAction error:", error);
    return {
      success: false,
      message: "Terjadi kesalahan saat mengunggah lampiran.",
    };
  }
}
