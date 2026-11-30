
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, LoaderCircle, AlertTriangle } from "lucide-react";

import { createClient } from "@/lib/supabase/client";

type AssignTicketFormProps = {
  ticketId: string;
  isQueueLocked?: boolean;
  lockingTicketNumber?: string | null;
  isUrgent?: boolean;
};

export default function AssignTicketForm({
  ticketId,
  isQueueLocked = false,
  lockingTicketNumber = null,
  isUrgent = false,
}: AssignTicketFormProps) {
  const router = useRouter();

  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleAssign = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");
    setLoading(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
      }

      const { error } = await supabase.rpc("assign_ticket", {
        p_ticket_id: ticketId,
        p_helpdesk_id: user.id,
        p_assignment_note: note.trim() || null,
      });

      if (error) {
        throw new Error(error.message);
      }

      setSuccessMessage("Tiket berhasil diambil dan ditugaskan kepada Anda.");
      setNote("");

      router.refresh();
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat mengambil tiket."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
          <ClipboardCheck size={21} />
        </div>

        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-slate-800">
              Ambil Tiket
            </h2>
            {isUrgent && (
              <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700">
                Prioritas Urgent
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Ambil tiket ini untuk mulai melakukan penanganan.
          </p>
        </div>
      </div>

      {isQueueLocked ? (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 shrink-0 text-amber-600" size={19} />
            <div>
              <h3 className="font-bold text-amber-900">
                Antrean FIFO Terkunci
              </h3>
              <p className="mt-1 text-sm text-amber-800 leading-6">
                Tiket ini belum dapat diambil karena terdapat tiket yang mengantre lebih awal
                {lockingTicketNumber && (
                  <> (<strong className="font-semibold text-amber-950">{lockingTicketNumber}</strong>)</>
                )}.
                Sesuai kebijakan antrean (FIFO), harap ambil dan selesaikan tiket antrean terdepan terlebih dahulu,
                kecuali tiket darurat berprioritas <strong>Urgent</strong>.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleAssign} className="mt-6 space-y-5">
        <div>
          <label
            htmlFor="assignment-note"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Catatan Pengambilan
            <span className="ml-2 font-normal text-slate-400">
              (Opsional)
            </span>
          </label>

          <textarea
            id="assignment-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            disabled={loading}
            rows={3}
            maxLength={1000}
            placeholder="Tambahkan catatan jika diperlukan..."
            className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-50 disabled:opacity-60"
          />

          <p className="mt-1 text-right text-xs text-slate-400">
            {note.length}/1000 karakter
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700"
          >
            {successMessage}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#102C46] px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <LoaderCircle size={17} className="animate-spin" />
                Memproses...
              </>
            ) : (
              <>
                <ClipboardCheck size={17} />
                Ambil Tiket
              </>
            )}
          </button>
        </div>
      </form>
      )}
    </section>
  );
}
