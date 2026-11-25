
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import TicketTable from "./ticket-table";
import type { TicketListItem } from "./types";

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">Memuat daftar tiket...</p>
    </div>
  );
}

export default function TicketsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <TicketsContent />
    </Suspense>
  );
}

async function TicketsContent() {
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

  const allowedRoles = [
    "super_admin",
    "direktur",
    "manager",
    "staff",
  ];

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    !allowedRoles.includes(profile.role)
  ) {
    redirect("/dashboard");
  }

  const { data: ticketData, error: ticketError } = await supabase
    .from("tickets")
    .select(
      "id, ticket_number, subject, status, created_by_user_id, current_helpdesk_id, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (ticketError) {
    return (
      <div className="min-h-screen bg-slate-100 p-8">
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">
          Gagal mengambil daftar tiket: {ticketError.message}
        </div>
      </div>
    );
  }

  type TicketRow = {
    id: string;
    ticket_number: string;
    subject: string;
    status: string;
    created_by_user_id: string;
    current_helpdesk_id: string | null;
    created_at: string;
  };

  const rawTickets = (ticketData ?? []) as TicketRow[];

  const profileIds = [
    ...new Set(
      rawTickets.flatMap((ticket) => [
        ticket.created_by_user_id,
        ...(ticket.current_helpdesk_id
          ? [ticket.current_helpdesk_id]
          : []),
      ])
    ),
  ];

  const profileMap = new Map<string, string>();

  if (profileIds.length > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", profileIds);

    if (profilesError) {
      return (
        <div className="min-h-screen bg-slate-100 p-8">
          <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">
            Gagal mengambil data pegawai: {profilesError.message}
          </div>
        </div>
      );
    }

    for (const item of profiles ?? []) {
      profileMap.set(item.id, item.full_name);
    }
  }

  const tickets: TicketListItem[] = rawTickets.map((ticket) => ({
    id: ticket.id,
    ticket_number: ticket.ticket_number,
    subject: ticket.subject,
    status: ticket.status,
    creator_name:
      profileMap.get(ticket.created_by_user_id) ?? "Pegawai tidak ditemukan",
    handler_name: ticket.current_helpdesk_id
      ? profileMap.get(ticket.current_helpdesk_id) ?? "Pegawai tidak ditemukan"
      : null,
    created_at: ticket.created_at,
  }));

  return (
    <div className="min-h-screen bg-slate-100">
      <main className="min-w-0 flex-1">
        <header className="border-b border-slate-200 bg-white px-6 py-5 lg:px-9">
          <h1 className="text-lg font-bold text-slate-800">
            Daftar Tiket
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Pantau tiket internal PT Informatics OASE.
          </p>
        </header>

        <section className="space-y-6 p-6 lg:p-9">
          <div>
            <p className="text-sm font-semibold text-blue-600">
              Manajemen Tiket
            </p>
            <h2 className="mt-2 text-2xl font-bold text-slate-800">
              Semua Tiket
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Daftar tiket yang dapat Anda akses berdasarkan hak akses.
            </p>
          </div>

          <TicketTable tickets={tickets} />

          <footer className="pt-3 text-center text-xs text-slate-400">
            © 2026 PT Informatics OASE · Ticketing System
          </footer>
        </section>
      </main>
    </div>
  );
}
