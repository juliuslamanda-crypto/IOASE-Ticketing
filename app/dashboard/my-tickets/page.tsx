
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ArrowLeft, Ticket } from "lucide-react";
import { parseTicketPriority, priorityConfig } from "@/lib/ticket-priority";

const statusConfig: Record<
  string,
  { label: string; className: string }
> = {
  new: {
    label: "Baru",
    className: "bg-blue-50 text-blue-700",
  },
  assigned: {
    label: "Sudah Diambil",
    className: "bg-purple-50 text-purple-700",
  },
  in_progress: {
    label: "Dalam Proses",
    className: "bg-amber-50 text-amber-700",
  },
  resolved: {
    label: "Selesai Ditangani",
    className: "bg-emerald-50 text-emerald-700",
  },
  closed: {
    label: "Ditutup",
    className: "bg-slate-100 text-slate-600",
  },
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">Memuat daftar tiket...</p>
    </div>
  );
}

export default function MyTicketsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <MyTicketsContent />
    </Suspense>
  );
}

async function MyTicketsContent() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active) {
    redirect("/");
  }

  if (!["manager", "staff"].includes(profile.role)) {
    redirect("/dashboard");
  }

  const { data: tickets, error: ticketError } = await supabase
    .from("tickets")
    .select(
      "id, ticket_number, subject, description, status, current_helpdesk_id, created_at"
    )
    .eq("created_by_user_id", user.id)
    .order("created_at", { ascending: false });

  if (ticketError) {
    throw new Error(
      `Gagal mengambil daftar tiket: ${ticketError.message}`
    );
  }

  const ticketList = tickets ?? [];

  // Mengambil seluruh tiket berstatus 'new' untuk menghitung posisi antrean secara global
  const { data: waitingTickets } = await supabase
    .from("tickets")
    .select("id, created_at")
    .eq("status", "new")
    .order("created_at", { ascending: true });

  const waitingList = waitingTickets ?? [];
  const queuePositionMap = new Map<string, number>();

  waitingList.forEach((waitingTicket, index) => {
    queuePositionMap.set(waitingTicket.id, index + 1);
  });

  const handlerIds = [
    ...new Set(
      ticketList
        .map((ticket) => ticket.current_helpdesk_id)
        .filter((id): id is string => id !== null)
    ),
  ];

  const handlerMap = new Map<string, string>();

  if (handlerIds.length > 0) {
    const { data: handlers, error: handlerError } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", handlerIds);

    if (handlerError) {
      throw new Error(
        `Gagal mengambil data petugas: ${handlerError.message}`
      );
    }

    for (const handler of handlers ?? []) {
      handlerMap.set(handler.id, handler.full_name);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 sm:px-6 lg:px-9">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={18} />
          Kembali ke Dashboard
        </Link>

        <div className="mb-6 mt-6">
          <p className="text-sm font-semibold text-blue-600">
            TICKETING OASE
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-800">
            Tiket Saya
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Daftar tiket yang telah Anda buat.
          </p>
        </div>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-5">
            <h2 className="font-bold text-slate-800">
              Riwayat Tiket
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Total {ticketList.length} tiket
            </p>
          </div>

          {ticketList.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Ticket
                size={42}
                className="mx-auto text-slate-300"
              />
              <h3 className="mt-4 font-semibold text-slate-700">
                Belum ada tiket
              </h3>
              <p className="mt-2 text-sm text-slate-400">
                Tiket yang Anda buat akan muncul di halaman ini.
              </p>
              <Link
                href="/dashboard/tickets/new"
                className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Buat Tiket
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-6 py-4 font-semibold">
                      Nomor Tiket
                    </th>
                    <th className="px-6 py-4 font-semibold">
                      Perihal
                    </th>
                    <th className="px-6 py-4 font-semibold">
                      Prioritas
                    </th>
                    <th className="px-6 py-4 font-semibold">
                      Petugas Penanganan
                    </th>
                    <th className="px-6 py-4 font-semibold">
                      Status
                    </th>
                    <th className="px-6 py-4 font-semibold">
                      Tanggal
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {ticketList.map((ticket) => {
                    const status =
                      statusConfig[ticket.status] ??
                      statusConfig.new;

                    return (
                      <tr
                        key={ticket.id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="whitespace-nowrap px-6 py-4 font-semibold">
                          <Link
                            href={`/dashboard/tickets/${ticket.id}`}
                            className="text-blue-700 hover:text-blue-900 hover:underline"
                          >
                            {ticket.ticket_number}
                          </Link>
                        </td>

                        <td className="max-w-[220px] px-6 py-4">
                          <p className="truncate font-medium text-slate-700">
                            {ticket.subject}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-6 py-4">
                          {(() => {
                            const { priority } = parseTicketPriority(
                              (ticket as unknown as { priority?: string }).priority,
                              ticket.description
                            );
                            return (
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                  priorityConfig[priority].badgeClass
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    priorityConfig[priority].dotClass
                                  }`}
                                />
                                {priorityConfig[priority].label}
                              </span>
                            );
                          })()}
                        </td>

                        <td className="whitespace-nowrap px-6 py-4 text-slate-600">
                          {ticket.current_helpdesk_id
                            ? handlerMap.get(ticket.current_helpdesk_id) ?? "-"
                            : "Belum diambil"}
                        </td>

                        <td className="whitespace-nowrap px-6 py-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
                            >
                              {status.label}
                            </span>

                            {ticket.status === "new" && queuePositionMap.has(ticket.id) && (
                              <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800 shadow-sm">
                                Antrean #{queuePositionMap.get(ticket.id)}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-6 py-4 text-xs text-slate-500">
                          {formatDate(ticket.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
