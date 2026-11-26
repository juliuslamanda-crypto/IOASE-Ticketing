
"use client";

import { useState, type FormEvent } from "react";
import { Send, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function CreateTicketForm() {
  const supabase = createClient();

  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ticketNumber, setTicketNumber] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setTicketNumber("");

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

      console.log("User login:", user.id);
      console.log("Email login:", user.email);

      console.log("Memulai INSERT + SELECT tiket...");

      const { data, error: insertError } = await supabase
        .from("tickets")
        .insert({
          subject: subject.trim(),
          description: description.trim(),
        })
        .select("id, ticket_number, created_by_user_id")
        .single();

      console.log("INSERT + SELECT result:", data);
      console.log("INSERT + SELECT error:", insertError);

      if (insertError) {
        throw insertError;
      }

      if (!data) {
        throw new Error("Tiket tidak mengembalikan data setelah disimpan.");
      }

      console.log("INSERT + SELECT BERHASIL");
      console.log("Ticket ID:", data.id);
      console.log("Ticket number:", data.ticket_number);
      console.log("Ticket creator:", data.created_by_user_id);

      setTicketNumber(data.ticket_number);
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
