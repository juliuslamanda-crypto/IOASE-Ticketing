
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ClipboardList,
  CircleAlert,
  Ticket,
  Clock3,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";

const roleNames: Record<string, string> = {
  super_admin: "Super Admin",
  direktur: "Direktur",
  manager: "Manager",
  staff: "Staff",
};

const statusConfig: Record<
  string,
  { label: string; className: string }
> = {
  new: {
    label: "Baru",
    className: "bg-blue-50 text-blue-700 ring-blue-200",
  },
  assigned: {
    label: "Ditugaskan",
    className: "bg-purple-50 text-purple-700 ring-purple-200",
  },
  in_progress: {
    label: "Dalam Proses",
    className: "bg-amber-50 text-amber-700 ring-amber-200",
  },
  resolved: {
    label: "Selesai Ditangani",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  closed: {
    label: "Ditutup",
    className: "bg-slate-100 text-slate-600 ring-slate-200",
  },
};

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">Memuat dashboard...</p>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<Loading />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role, is_active, division_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active) {
    await supabase.auth.signOut();
    redirect("/");
  }

  const roleLabel = roleNames[profile.role];

  if (!roleLabel) {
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
      division.division_name ===
        "Teknik Pemeliharaan Sistem Aplikasi & Jaringan";
  }

  const canAccessAllTickets =
    ["super_admin", "direktur"].includes(profile.role) || isTechnicalEmployee;
  const baseTicketListHref = canAccessAllTickets
    ? "/dashboard/tickets"
    : "/dashboard/my-tickets";

  const [
    totalResult,
    newResult,
    assignedResult,
    progressResult,
    resolvedResult,
    closedResult,
    ticketsResult,
  ] = await Promise.all([
    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true }),

    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "new"),

    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "assigned"),

    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "in_progress"),

    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "resolved"),

    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "closed"),

    supabase
      .from("tickets")
      .select(
        "id, ticket_number, subject, status, created_by_user_id, current_helpdesk_id, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const queryError =
    totalResult.error ||
    newResult.error ||
    assignedResult.error ||
    progressResult.error ||
    resolvedResult.error ||
    closedResult.error ||
    ticketsResult.error;

  type RecentTicket = {
    id: string;
    ticket_number: string;
    subject: string;
    status: string;
    created_by_user_id: string;
    current_helpdesk_id: string | null;
    created_at: string;
  };

  const recentTickets = (ticketsResult.data ?? []) as RecentTicket[];

  const profileIds = [
    ...new Set(
      recentTickets.flatMap((ticket) => [
        ticket.created_by_user_id,
        ...(ticket.current_helpdesk_id
          ? [ticket.current_helpdesk_id]
          : []),
      ])
    ),
  ];

  const profileMap = new Map<string, string>();
  let profilesError = null;

  if (profileIds.length > 0) {
    const result = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", profileIds);

    profilesError = result.error;

    for (const item of result.data ?? []) {
      profileMap.set(item.id, item.full_name);
    }
  }

  const metrics = [
    {
      label: "Total Tiket",
      value: totalResult.count ?? 0,
      icon: ClipboardList,
      iconClass: "bg-blue-50 text-blue-600",
      description: "Seluruh tiket yang dapat diakses",
      href: baseTicketListHref,
    },
    {
      label: "Tiket Baru",
      value: newResult.count ?? 0,
      icon: CircleAlert,
      iconClass: "bg-sky-50 text-sky-600",
      description: "Menunggu diambil",
      href: `${baseTicketListHref}?status=new`,
    },
    {
      label: "Ditugaskan",
      value: assignedResult.count ?? 0,
      icon: Ticket,
      iconClass: "bg-purple-50 text-purple-600",
      description: "Sudah diambil petugas",
      href: `${baseTicketListHref}?status=assigned`,
    },
    {
      label: "Dalam Proses",
      value: progressResult.count ?? 0,
      icon: Clock3,
      iconClass: "bg-amber-50 text-amber-600",
      description: "Sedang ditangani",
      href: `${baseTicketListHref}?status=in_progress`,
    },
    {
      label: "Selesai Ditangani",
      value: resolvedResult.count ?? 0,
      icon: CheckCircle2,
      iconClass: "bg-emerald-50 text-emerald-600",
      description: "Menunggu penutupan",
      href: `${baseTicketListHref}?status=resolved`,
    },
    {
      label: "Ditutup",
      value: closedResult.count ?? 0,
      icon: CheckCircle2,
      iconClass: "bg-slate-100 text-slate-600",
      description: "Tiket telah ditutup",
      href: `${baseTicketListHref}?status=closed`,
    },
  ];

  const avatarUrl =
    typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : null;

  return (
    <div className="min-h-screen bg-slate-100">
      <main className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5 lg:px-9">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Dashboard
            </h2>
            <p className="text-xs text-slate-500">
              Ringkasan aktivitas Ticketing OASE
            </p>
          </div>

          <Link
            href="/dashboard/profile"
            className="flex items-center gap-3 rounded-xl px-2 py-1 transition hover:bg-slate-50"
          >
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-700">
                {profile.full_name}
              </p>
              <p className="text-xs text-slate-400">
                {roleLabel}
              </p>
            </div>

            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-blue-50 font-bold text-blue-700">
              {avatarUrl ? (
                <Image
                  src={avatarUrl}
                  alt={`Foto profil ${profile.full_name}`}
                  width={40}
                  height={40}
                  unoptimized
                  className="h-full w-full object-cover"
                />
              ) : (
                profile.full_name.charAt(0).toUpperCase()
              )}
            </div>
          </Link>
        </header>

        <div className="space-y-8 p-6 lg:p-9">
          <section>
            <p className="text-sm font-semibold text-blue-600">
              Ringkasan Operasional
            </p>

            <h1 className="mt-2 text-2xl font-bold text-slate-800 lg:text-3xl">
              Selamat datang, {profile.full_name}!
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Berikut ringkasan aktivitas tiket internal OASE.
            </p>
          </section>

          {queryError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              Gagal mengambil sebagian data dashboard:{" "}
              {queryError.message}
            </div>
          )}

          {profilesError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              Gagal mengambil nama pegawai: {profilesError.message}
            </div>
          )}

          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-slate-800">
                Statistik Tiket
              </h2>

              <span className="text-xs text-slate-400">
                Data dari Supabase
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {metrics.map((metric) => {
                const Icon = metric.icon;

                return (
                  <Link
                    key={metric.label}
                    href={metric.href}
                    className="group block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-500 transition group-hover:text-blue-700">
                          {metric.label}
                        </p>

                        <p className="mt-3 text-3xl font-bold text-slate-800">
                          {metric.value}
                        </p>
                      </div>

                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl transition group-hover:scale-105 ${metric.iconClass}`}
                      >
                        <Icon size={21} />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                      <p className="text-slate-400">
                        {metric.description}
                      </p>

                      <span className="inline-flex shrink-0 items-center gap-1 font-medium text-slate-400 transition group-hover:text-blue-600">
                        Lihat
                        <ArrowRight
                          size={13}
                          className="transition-transform group-hover:translate-x-0.5"
                        />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <section
            id="recent-tickets"
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="font-bold text-slate-800">
                  Tiket Terbaru
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Maksimal 8 tiket terakhir yang dapat Anda akses
                </p>
              </div>

              <Link
                href={baseTicketListHref}
                className="rounded-lg bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
              >
                Lihat Semua Tiket
              </Link>
            </div>

            {recentTickets.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <ClipboardList
                  size={40}
                  className="mx-auto text-slate-300"
                />

                <h3 className="mt-4 font-semibold text-slate-700">
                  Belum ada tiket
                </h3>

                <p className="mt-2 text-sm text-slate-400">
                  Tiket yang dapat Anda akses akan muncul di sini.
                </p>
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
                        Pembuat Tiket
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
                    {recentTickets.map((ticket) => {
                      const status =
                        statusConfig[ticket.status] ??
                        statusConfig.new;

                      return (
                        <tr
                          key={ticket.id}
                          className="transition hover:bg-slate-50"
                        >
                          <td className="whitespace-nowrap px-6 py-4 font-semibold text-blue-700">
                            <Link
                              href={`/dashboard/tickets/${ticket.id}`}
                              className="hover:underline"
                            >
                              {ticket.ticket_number}
                            </Link>
                          </td>

                          <td className="max-w-[200px] px-6 py-4">
                            <p className="truncate font-medium text-slate-700">
                              {ticket.subject}
                            </p>
                          </td>

                          <td className="whitespace-nowrap px-6 py-4 text-slate-600">
                            {profileMap.get(ticket.created_by_user_id) ??
                              "Pegawai tidak ditemukan"}
                          </td>

                          <td className="whitespace-nowrap px-6 py-4 text-slate-600">
                            {ticket.current_helpdesk_id
                              ? profileMap.get(ticket.current_helpdesk_id) ??
                                "Pegawai tidak ditemukan"
                              : "Belum diambil"}
                          </td>

                          <td className="whitespace-nowrap px-6 py-4">
                            <span
                              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${status.className}`}
                            >
                              {status.label}
                            </span>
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

          <footer className="pb-3 text-center text-xs text-slate-400">
            © 2026 PT Informatics OASE · Ticketing System
          </footer>
        </div>
      </main>
    </div>
  );
}
