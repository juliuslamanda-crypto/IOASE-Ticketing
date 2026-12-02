import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import {
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  Clock3,
  Ticket,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { parseTicketPriority } from "@/lib/ticket-priority";
import {
  WIDGET_STATUS_MAP,
  isValidWidgetStatusSlug,
  type WidgetStatusMeta,
} from "@/lib/ticket-status-pages";
import TicketTable from "../../tickets/ticket-table";
import type { TicketListItem } from "../../tickets/types";

const TECHNICAL_DIVISION =
  "Teknik Pemeliharaan Sistem Aplikasi & Jaringan";

function renderStatusIcon(iconKey: WidgetStatusMeta["iconKey"]) {
  switch (iconKey) {
    case "clipboard":
      return <ClipboardList size={22} />;
    case "alert":
      return <CircleAlert size={22} />;
    case "ticket":
      return <Ticket size={22} />;
    case "clock":
      return <Clock3 size={22} />;
    case "check":
    case "closed":
      return <CheckCircle2 size={22} />;
  }
}

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">Memuat halaman status tiket...</p>
    </div>
  );
}

export default function StatusTicketsPage({
  params,
}: {
  params: Promise<{ status: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <StatusTicketsContent params={params} />
    </Suspense>
  );
}

async function StatusTicketsContent({
  params,
}: {
  params: Promise<{ status: string }>;
}) {
  await connection();

  const { status } = await params;

  if (!isValidWidgetStatusSlug(status)) {
    notFound();
  }

  const meta = WIDGET_STATUS_MAP[status];
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active, division_id")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    !["super_admin", "direktur", "manager", "staff"].includes(profile.role)
  ) {
    redirect("/");
  }

  let isTechnicalEmployee = false;
  if (["manager", "staff"].includes(profile.role) && profile.division_id) {
    const { data: division } = await supabase
      .from("divisions")
      .select("division_name, is_active")
      .eq("id", profile.division_id)
      .maybeSingle();

    isTechnicalEmployee =
      division?.is_active === true &&
      division.division_name === TECHNICAL_DIVISION;
  }

  const canAccessAllTickets =
    ["super_admin", "direktur"].includes(profile.role) || isTechnicalEmployee;
  const canUseMyTickets = ["manager", "staff"].includes(profile.role);

  let ticketQuery = supabase
    .from("tickets")
    .select(
      "id, ticket_number, subject, description, status, created_by_user_id, current_helpdesk_id, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (!canAccessAllTickets) {
    ticketQuery = ticketQuery.eq("created_by_user_id", user.id);
  }

  if (status !== "all") {
    ticketQuery = ticketQuery.eq("status", status);
  }

  const [ticketResult, waitingResult] = await Promise.all([
    ticketQuery,
    status === "all" || status === "new"
      ? supabase
          .from("tickets")
          .select("id, created_at")
          .eq("status", "new")
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [] }),
  ]);

  if (ticketResult.error) {
    return (
      <div className="min-h-screen bg-slate-100 p-8">
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">
          Gagal mengambil data tiket: {ticketResult.error.message}
        </div>
      </div>
    );
  }

  type TicketRow = {
    id: string;
    ticket_number: string;
    subject: string;
    description: string;
    status: string;
    created_by_user_id: string;
    current_helpdesk_id: string | null;
    created_at: string;
    priority?: string;
  };

  const rawTickets = (ticketResult.data ?? []) as TicketRow[];

  const profileIds = [
    ...new Set(
      rawTickets.flatMap((ticket) => [
        ...(canAccessAllTickets ? [ticket.created_by_user_id] : []),
        ...(ticket.current_helpdesk_id ? [ticket.current_helpdesk_id] : []),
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

  const queuePositionMap = new Map<string, number>();
  (waitingResult.data ?? []).forEach((item, index) => {
    queuePositionMap.set(item.id, index + 1);
  });

  const tickets: TicketListItem[] = rawTickets.map((ticket) => {
    const { priority } = parseTicketPriority(
      ticket.priority,
      ticket.description
    );

    return {
      id: ticket.id,
      ticket_number: ticket.ticket_number,
      subject: ticket.subject,
      status: ticket.status,
      creator_name: canAccessAllTickets
        ? profileMap.get(ticket.created_by_user_id) ?? "Pegawai tidak ditemukan"
        : "Saya",
      handler_name: ticket.current_helpdesk_id
        ? profileMap.get(ticket.current_helpdesk_id) ?? "Pegawai tidak ditemukan"
        : null,
      created_at: ticket.created_at,
      queue_position: queuePositionMap.get(ticket.id) ?? null,
      priority,
    };
  });

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 sm:px-6 lg:px-9">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* HEADER KATEGORI STATUS */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${meta.iconClass}`}
            >
              {renderStatusIcon(meta.iconKey)}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.badgeClass}`}
                >
                  {meta.eyebrow}
                </span>
                <span className="text-xs text-slate-400">
                  {tickets.length} tiket ditemukan
                </span>
              </div>

              <h1 className="mt-2 text-2xl font-bold text-slate-800">
                {meta.pageTitle}
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                {meta.pageDescription}
              </p>
            </div>
          </div>
        </section>

        {/* DAFTAR TIKET */}
        {tickets.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
            <div
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${meta.iconClass}`}
            >
              {renderStatusIcon(meta.iconKey)}
            </div>

            <h2 className="mt-4 font-semibold text-slate-700">
              Belum ada tiket pada kategori &ldquo;{meta.pageTitle}&rdquo;
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Tiket dengan status ini akan otomatis tampil di halaman ini.
            </p>

            {canUseMyTickets && (
              <div className="mt-6">
                <Link
                  href="/dashboard/tickets/new"
                  className="inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  Buat Tiket Baru
                </Link>
              </div>
            )}
          </section>
        ) : (
          <TicketTable
            key={status}
            tickets={tickets}
            initialStatus={status}
            title={`Daftar ${meta.pageTitle}`}
            showCreatorColumn={canAccessAllTickets}
            showStatusFilter={status === "all"}
          />
        )}

        <footer className="pb-3 text-center text-xs text-slate-400">
          © 2026 PT Informatics OASE · Ticketing System
        </footer>
      </div>
    </main>
  );
}
