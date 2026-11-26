
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  CheckCircle2,
  Play,
  Send,
  AlertCircle,
  X,
} from "lucide-react";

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

  const [description, setDescription] = useState("");
  const [loadingNote, setLoadingNote] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);

  const canAddNote =
    status === "assigned" || status === "in_progress";

  const handleAddNote = async () => {
    const trimmedDescription = description.trim();

    if (!trimmedDescription) {
      setError("Catatan progres tidak boleh kosong.");
      return;
    }

    setLoadingNote(true);
    setError("");
    setMessage("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Sesi pengguna tidak ditemukan.");
      }

      const { error: insertError } = await supabase
        .from("ticket_updates")
        .insert({
          ticket_id: ticketId,
          author_user_id: user.id,
          progress_description: trimmedDescription,
        });

      if (insertError) throw insertError;

      setDescription("");
      setMessage("Catatan progres berhasil ditambahkan.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menambahkan catatan progres."
      );
    } finally {
      setLoadingNote(false);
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
