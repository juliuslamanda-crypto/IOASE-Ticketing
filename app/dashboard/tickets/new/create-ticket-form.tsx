
"use client";

import { useState, useRef, type FormEvent, type ChangeEvent } from "react";
import { Send, CheckCircle2, Paperclip, X, FileText, Image as ImageIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  type TicketPriority,
  priorityConfig,
} from "@/lib/ticket-priority";
import {
  formatTicketDescriptionWithMetadata,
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

export default function CreateTicketForm() {
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TicketPriority>("medium");
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [error, setError] = useState("");
  const [ticketNumber, setTicketNumber] = useState("");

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
      setError(`Maksimal ${MAX_ATTACHMENTS} lampiran per tiket.`);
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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setTicketNumber("");
    setUploadStatus("");

    if (!subject.trim() || !description.trim()) {
      setError("Perihal dan deskripsi tiket wajib diisi.");
      return;
    }

    setLoading(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        throw new Error("Pengguna belum login.");
      }

      // 1. Upload lampiran jika ada
      const uploadedAttachments: TicketAttachmentItem[] = [];

      if (files.length > 0) {
        setUploadStatus("Mengunggah lampiran...");

        for (const file of files) {
          const timestamp = Date.now();
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const filePath = `${user.id}/${timestamp}_${safeName}`;

          const { error: uploadErr } = await supabase.storage
            .from("ticket-attachments")
            .upload(filePath, file, {
              upsert: false,
            });

          if (uploadErr) {
            console.error("Upload attachment error:", uploadErr);
            throw new Error(`Gagal mengunggah lampiran "${file.name}": ${uploadErr.message}`);
          }

          const { data: publicData } = supabase.storage
            .from("ticket-attachments")
            .getPublicUrl(filePath);

          uploadedAttachments.push({
            name: file.name,
            url: publicData.publicUrl,
            size: file.size,
            type: file.type || "application/octet-stream",
          });
        }
      }

      setUploadStatus("Menyimpan data tiket...");

      const payload: Record<string, unknown> = {
        subject: subject.trim(),
        description: formatTicketDescriptionWithMetadata(priority, description, uploadedAttachments),
      };

      // Coba masukkan priority jika kolom sudah ada di Supabase
      try {
        payload.priority = priority;
      } catch {
        // Abaikan jika tidak didukung
      }

      let { data, error: insertError } = await supabase
        .from("tickets")
        .insert(payload)
        .select("id, ticket_number, created_by_user_id")
        .single();

      // Fallback jika database belum ada kolom priority (error PGRST204)
      if (insertError && insertError.code === "PGRST204") {
        delete payload.priority;
        const retryResult = await supabase
          .from("tickets")
          .insert(payload)
          .select("id, ticket_number, created_by_user_id")
          .single();
        data = retryResult.data;
        insertError = retryResult.error;
      }

      if (insertError) {
        throw insertError;
      }

      if (!data) {
        throw new Error("Tiket tidak mengembalikan data setelah disimpan.");
      }

      setTicketNumber(data.ticket_number);
      setFiles([]);
    } catch (err: unknown) {
      console.error("Create ticket error:", err);

      if (typeof err === "object" && err !== null) {
        const errorObject = err as Record<string, unknown>;

        console.log("Error properties:", Object.getOwnPropertyNames(err));
        console.log("Error message:", errorObject.message);
        console.log("Error code:", errorObject.code);
        console.log("Error details:", errorObject.details);
        console.log("Error hint:", errorObject.hint);

        setError(
          typeof errorObject.message === "string"
            ? errorObject.message
            : "Terjadi kesalahan saat membuat tiket."
        );
      } else {
        setError("Terjadi kesalahan saat membuat tiket.");
      }
    } finally {
      setLoading(false);
    }
  };

  if (ticketNumber) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 size={34} />
        </div>

        <h2 className="mt-5 text-xl font-bold text-slate-800">
          Tiket Berhasil Dibuat
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Proses INSERT dan pembacaan data tiket berhasil.
        </p>

        <div className="mt-6 rounded-xl bg-slate-50 p-5">
          <p className="text-xs font-semibold uppercase text-slate-400">
            Nomor Tiket
          </p>
          <p className="mt-2 text-xl font-bold text-blue-700">
            {ticketNumber}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setTicketNumber("");
            setSubject("");
            setDescription("");
            setError("");
          }}
          className="mt-6 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          Kembali
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label
            htmlFor="subject"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Perihal <span className="text-red-500">*</span>
          </label>

          <input
            id="subject"
            type="text"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="Contoh: Kendala pada aplikasi"
            required
            maxLength={150}
            disabled={loading}
            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">
            Tingkat Prioritas <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                {
                  id: "low",
                  label: "Low",
                  desc: "Kendala minor",
                  color: "border-slate-200 hover:border-slate-300 text-slate-700",
                  active: "border-slate-500 bg-slate-50 ring-2 ring-slate-200",
                },
                {
                  id: "medium",
                  label: "Medium",
                  desc: "Gangguan operasional",
                  color: "border-blue-200 hover:border-blue-300 text-blue-700",
                  active: "border-blue-600 bg-blue-50 ring-2 ring-blue-200",
                },
                {
                  id: "high",
                  label: "High",
                  desc: "Mendesak / divisi",
                  color: "border-amber-200 hover:border-amber-300 text-amber-700",
                  active: "border-amber-500 bg-amber-50 ring-2 ring-amber-200",
                },
                {
                  id: "urgent",
                  label: "Urgent",
                  desc: "Kritis / darurat",
                  color: "border-red-200 hover:border-red-300 text-red-700",
                  active: "border-red-600 bg-red-50 ring-2 ring-red-200",
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPriority(opt.id)}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                  priority === opt.id ? opt.active : `${opt.color} bg-white`
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      priorityConfig[opt.id].dotClass
                    }`}
                  />
                  <span>{opt.label}</span>
                </div>
                <span className="mt-1 text-xs text-slate-500">{opt.desc}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="description"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Deskripsi <span className="text-red-500">*</span>
          </label>

          <textarea
            id="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={6}
            placeholder="Jelaskan permasalahan atau kebutuhan Anda secara rinci..."
            required
            disabled={loading}
            className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        {/* LAMPIRAN FILE & GAMBAR */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-semibold text-slate-700">
              Lampiran Pendukung
              <span className="ml-1.5 text-xs font-normal text-slate-400">
                (Opsional, maks. {MAX_ATTACHMENTS} file)
              </span>
            </label>
            <span className="text-xs text-slate-400">
              {files.length}/{MAX_ATTACHMENTS} file
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.pdf,.docx,.xlsx,.csv,.txt,.log"
            onChange={handleFileSelect}
            className="hidden"
          />

          <div
            onClick={() => {
              if (files.length < MAX_ATTACHMENTS && !loading) {
                fileInputRef.current?.click();
              }
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
              files.length >= MAX_ATTACHMENTS || loading
                ? "border-slate-200 bg-slate-50 cursor-not-allowed opacity-60"
                : "border-slate-300 bg-slate-50/50 hover:border-blue-400 hover:bg-blue-50/20 cursor-pointer"
            }`}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 mb-2">
              <Paperclip size={20} />
            </div>
            <p className="text-sm font-semibold text-slate-700">
              Klik untuk memilih screenshot atau dokumen kendala
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Mendukung Gambar (JPG, PNG, WEBP), Dokumen (PDF, Excel, Word, CSV), dan Log (TXT). Maks. 5 MB per file.
            </p>
          </div>

          {/* DAFTAR FILE TERPILIH */}
          {files.length > 0 && (
            <div className="mt-3 space-y-2">
              {files.map((file, idx) => {
                const isImage = file.type.startsWith("image/");
                return (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        {isImage ? <ImageIcon size={18} /> : <FileText size={18} />}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-800">
                          {file.name}
                        </p>
                        <p className="text-xs text-slate-400">
                          {formatFileSize(file.size)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => removeFile(idx)}
                      className="ml-3 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition"
                      title="Hapus file"
                    >
                      <X size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {uploadStatus && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-700 animate-pulse">
            {uploadStatus}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="border-t border-slate-100 pt-5">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <Send size={17} />
            {loading ? "Membuat Tiket..." : "Buat Tiket"} 
          </button>
        </div>
      </form>
    </section>
  );
}
