
"use client";

import { useState, useRef, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  CheckCircle2,
  Play,
  Send,
  AlertCircle,
  X,
  Paperclip,
  FileText,
  Image as ImageIcon,
} from "lucide-react";
import {
  formatProgressNoteWithAttachments,
  formatFileSize,
  type TicketAttachmentItem,
} from "@/lib/ticket-attachments";

const MAX_ATTACHMENTS = 3;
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

type TicketStatus =
  | "assigned"
  | "in_progress"
  | "resolved";

type Props = {
  ticketId: string;
  status: TicketStatus;
};

const nextStatus: Record<
  TicketStatus,
  { value: TicketStatus; label: string } | null
> = {
  assigned: {
    value: "in_progress",
    label: "Mulai Penanganan",
  },
  in_progress: {
    value: "resolved",
    label: "Tandai Penanganan Selesai",
  },
  resolved: null,
};

export default function TicketHandlingPanel({
  ticketId,
  status,
}: Props) {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [loadingNote, setLoadingNote] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);

  const canAddNote =
    status === "assigned" || status === "in_progress";

  const handleFileSelect = (event: ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files) return;
    setError("");

    const selectedList = Array.from(event.target.files);
    const validFiles: File[] = [];

    for (const file of selectedList) {
      const ext = "." + file.name.split(".").pop()?.toLowerCase();
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        setError(`Format file "${file.name}" tidak diizinkan. Gunakan JPG, PNG, WEBP, PDF, DOCX, XLSX, CSV, atau TXT.`);
        return;
      }

      if (file.size > MAX_FILE_SIZE) {
        setError(`Ukuran file "${file.name}" melebihi batas 5 MB.`);
        return;
      }

      validFiles.push(file);
    }

    if (files.length + validFiles.length > MAX_ATTACHMENTS) {
      setError(`Maksimal ${MAX_ATTACHMENTS} file lampiran bukti.`);
      return;
    }

    setFiles((prev) => [...prev, ...validFiles]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddNote = async () => {
    const trimmedDescription = description.trim();

    if (!trimmedDescription) {
      setError("Catatan progres tidak boleh kosong.");
      return;
    }

    setLoadingNote(true);
    setError("");
    setMessage("");
    setUploadStatus("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Sesi pengguna tidak ditemukan.");
      }

      // Upload file lampiran bukti jika ada
      const uploadedAttachments: TicketAttachmentItem[] = [];
      if (files.length > 0) {
        setUploadStatus("Mengunggah lampiran bukti penanganan...");

        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const fileExt = file.name.split(".").pop() || "bin";
          const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
          const filePath = `progress_${user.id}/${Date.now()}_${i}_${safeName}`;

          const { error: uploadError } = await supabase.storage
            .from("ticket-attachments")
            .upload(filePath, file, {
              cacheControl: "3600",
              upsert: false,
            });

          if (uploadError) {
            console.error("Progress attachment upload error:", uploadError);
            throw new Error(`Gagal mengunggah file "${file.name}": ${uploadError.message}`);
          }

          const { data: publicUrlData } = supabase.storage
            .from("ticket-attachments")
            .getPublicUrl(filePath);

          uploadedAttachments.push({
            name: file.name,
            url: publicUrlData.publicUrl,
            size: file.size,
            type: file.type || `application/${fileExt}`,
          });
        }
      }

      const finalProgressDescription = formatProgressNoteWithAttachments(
        trimmedDescription,
        uploadedAttachments
      );

      const { error: insertError } = await supabase
        .from("ticket_updates")
        .insert({
          ticket_id: ticketId,
          author_user_id: user.id,
          progress_description: finalProgressDescription,
        });

      if (insertError) throw insertError;

      setDescription("");
      setFiles([]);
      setUploadStatus("");
      setMessage("Catatan perkembangan dan bukti berhasil ditambahkan.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menambahkan catatan progres."
      );
    } finally {
      setLoadingNote(false);
      setUploadStatus("");
    }
  };

  const handleStatusChange = async () => {
    const transition = nextStatus[status];

    if (!transition) return;

    setLoadingStatus(true);
    setError("");
    setMessage("");

    try {
      const { error: rpcError } = await supabase.rpc(
        "update_ticket_status",
        {
          p_ticket_id: ticketId,
          p_new_status: transition.value,
        }
      );

      if (rpcError) throw rpcError;

      setShowConfirm(false);
      setMessage("Status tiket berhasil diperbarui.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memperbarui status tiket."
      );
    } finally {
      setLoadingStatus(false);
    }
  };

  const transition = nextStatus[status];

  return (
    <>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-800">
          Penanganan Tiket
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Perbarui status dan catat perkembangan penanganan tiket.
        </p>

        {canAddNote && (
          <div className="mt-5">
            <label
              htmlFor="progress-description"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Catatan Perkembangan
            </label>

            <textarea
              id="progress-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="Tuliskan perkembangan penanganan tiket..."
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />

            {/* LAMPIRAN BUKTI (FILE / SCREENSHOT) */}
            <div className="mt-3">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,.pdf,.docx,.xlsx,.csv,.txt,.log"
                onChange={handleFileSelect}
                className="hidden"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loadingNote || files.length >= MAX_ATTACHMENTS}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  <Paperclip size={14} className="text-slate-500" />
                  <span>Lampirkan Bukti / Foto ({files.length}/{MAX_ATTACHMENTS})</span>
                </button>
                <span className="text-[11px] text-slate-400">
                  Maks. 3 file (gambar / dokumen, maks 5MB)
                </span>
              </div>

              {/* DAFTAR FILE TERPILIH */}
              {files.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {files.map((file, idx) => {
                    const isImg = file.type.startsWith("image/");
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 shadow-2xs"
                      >
                        {isImg ? (
                          <ImageIcon size={14} className="text-blue-500" />
                        ) : (
                          <FileText size={14} className="text-slate-500" />
                        )}
                        <span className="max-w-[140px] truncate font-medium">
                          {file.name}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          ({formatFileSize(file.size)})
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          className="ml-1 text-slate-400 hover:text-red-500"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {uploadStatus && (
              <p className="mt-2 text-xs font-medium text-blue-600 animate-pulse">
                {uploadStatus}
              </p>
            )}

            <button
              type="button"
              onClick={handleAddNote}
              disabled={loadingNote || !description.trim()}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send size={16} />
              {loadingNote ? "Menyimpan..." : "Tambah Catatan"}
            </button>
          </div>
        )}

        {transition && (
          <div className="mt-5 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              disabled={loadingStatus || loadingNote}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {status === "assigned" ? (
                <Play size={17} />
              ) : (
                <CheckCircle2 size={17} />
              )}

              {transition.label}
            </button>
          </div>
        )}

        {status === "resolved" && (
          <p className="mt-5 rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
            Penanganan tiket telah selesai. Tidak ada tindakan lanjutan.
          </p>
        )}

        {message && (
          <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
            {message}
          </p>
        )}

        {error && (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </section>

      {showConfirm && transition && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <AlertCircle size={26} />
              </div>

              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                disabled={loadingStatus}
                aria-label="Tutup pop-up"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <h3
              id="confirm-title"
              className="mt-4 text-lg font-bold text-slate-800"
            >
              Konfirmasi Perubahan Status
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Apakah kamu yakin ingin mengubah status tiket menjadi{" "}
              <span className="font-semibold text-slate-800">
                {transition.value === "in_progress"
                  ? "Dalam Proses"
                  : "Selesai Ditangani"}
              </span>
              ?
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                disabled={loadingStatus}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>

              <button
                type="button"
                onClick={handleStatusChange}
                disabled={loadingStatus}
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loadingStatus ? "Memproses..." : "Ya, Lanjutkan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
