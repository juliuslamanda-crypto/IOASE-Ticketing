
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, LoaderCircle } from "lucide-react";

import { createClient } from "@/lib/supabase/client";

type HandlerOption = {
  id: string;
  full_name: string;
  role: string;
};

type Props = {
  ticketId: string;
  handlers: HandlerOption[];
};

export default function RequestTransferForm({
  ticketId,
  handlers,
}: Props) {
  const router = useRouter();

  const [selectedHandlerId, setSelectedHandlerId] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    if (!selectedHandlerId) {
      setErrorMessage("Pilih petugas tujuan transfer.");
      return;
    }

    if (reason.trim().length < 5) {
      setErrorMessage("Alasan transfer minimal 5 karakter.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { error } = await supabase.rpc("transfer_ticket", {
        p_ticket_id: ticketId,
        p_new_helpdesk_id: selectedHandlerId,
        p_transfer_note: reason.trim(),
      });

      if (error) {
        throw new Error(error.message);
      }

      setSuccessMessage("Tiket berhasil dialihkan kepada petugas tujuan.");
      setSelectedHandlerId("");
      setReason("");

      router.refresh();
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Gagal melakukan transfer tiket."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
          <ArrowRightLeft size={21} />
        </div>

        <div>
          <h2 className="font-bold text-slate-800">
            Transfer Penanganan Tiket
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Alihkan penanganan tiket secara langsung kepada petugas Divisi Teknik lainnya.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <label
            htmlFor="transfer-handler"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Petugas Tujuan
          </label>

          <select
            id="transfer-handler"
            value={selectedHandlerId}
            onChange={(event) => setSelectedHandlerId(event.target.value)}
            disabled={loading || handlers.length === 0}
            required
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50 disabled:opacity-60"
          >
            <option value="">Pilih petugas tujuan</option>
            {handlers.map((handler) => (
              <option key={handler.id} value={handler.id}>
                {handler.full_name} (
                {handler.role === "manager" ? "Manager" : "Staff"})
              </option>
            ))}
          </select>

          {handlers.length === 0 && (
            <p className="mt-2 text-xs text-amber-600">
              Tidak ada petugas lain yang tersedia sebagai tujuan transfer.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="transfer-reason"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Alasan Transfer
          </label>

          <textarea
            id="transfer-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            disabled={loading}
            required
            minLength={5}
            maxLength={1000}
            rows={4}
            placeholder="Jelaskan alasan pengalihan penanganan tiket..."
            className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-50 disabled:opacity-60"
          />

          <p className="mt-1 text-right text-xs text-slate-400">
            {reason.length}/1000 karakter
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
            disabled={
              loading ||
              handlers.length === 0 ||
              !selectedHandlerId ||
              reason.trim().length < 5
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[#102C46] px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <LoaderCircle size={17} className="animate-spin" />
                Memproses...
              </>
            ) : (
              <>
                <ArrowRightLeft size={17} />
                Transfer Tiket
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
