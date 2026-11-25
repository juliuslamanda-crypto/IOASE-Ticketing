
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  ClipboardList,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">Memuat riwayat transfer...</p>
    </div>
  );
}

export default function TransfersPage() {
  return (
    <Suspense fallback={<Loading />}>
      <TransfersContent />
    </Suspense>
  );
}

async function TransfersContent() {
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

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    profile.role !== "super_admin"
  ) {
    redirect("/dashboard");
  }

  // Mengambil riwayat transfer dari tabel ticket_assignments.
  const { data: assignments, error: assignmentError } = await supabase
    .from("ticket_assignments")
    .select(
      "id, ticket_id, from_helpdesk_id, to_helpdesk_id, assigned_by_user_id, assignment_note, assigned_at"
    )
    .not("from_helpdesk_id", "is", null)
    .order("assigned_at", { ascending: false });

  if (assignmentError) {
    throw new Error(
      `Gagal mengambil riwayat transfer: ${assignmentError.message}`
    );
  }

  const transferRows = assignments ?? [];

  const ticketIds = [
    ...new Set(transferRows.map((item) => item.ticket_id)),
  ];

  const userIds = [
    ...new Set(
      transferRows.flatMap((item) => [
        item.from_helpdesk_id,
        item.to_helpdesk_id,
        item.assigned_by_user_id,
      ])
    ),
  ];

  let tickets: {
    id: string;
    ticket_number: string;
    subject: string;
  }[] = [];

  if (ticketIds.length > 0) {
    const { data, error } = await supabase
      .from("tickets")
      .select("id, ticket_number, subject")
      .in("id", ticketIds);

    if (error) {
      throw new Error(`Gagal mengambil data tiket: ${error.message}`);
    }

    tickets = data ?? [];
  }

  let users: {
    id: string;
    full_name: string;
    division_id: string | null;
  }[] = [];

  if (userIds.length > 0) {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, division_id")
      .in("id", userIds);

    if (error) {
      throw new Error(`Gagal mengambil data pegawai: ${error.message}`);
    }

    users = data ?? [];
  }

  const divisionIds = [
    ...new Set(
      users
        .map((item) => item.division_id)
        .filter((id): id is string => id !== null)
    ),
  ];

  let divisions: {
    id: string;
    division_name: string;
  }[] = [];

  if (divisionIds.length > 0) {
    const { data, error } = await supabase
      .from("divisions")
      .select("id, division_name")
      .in("id", divisionIds);

    if (error) {
      throw new Error(
        `Gagal mengambil data divisi: ${error.message}`
      );
    }

    divisions = data ?? [];
  }

  const ticketMap = new Map(
    tickets.map((item) => [item.id, item])
  );

  const userMap = new Map(
    users.map((item) => [item.id, item])
  );

  const divisionMap = new Map(
    divisions.map((item) => [item.id, item.division_name])
  );

  function getEmployeeName(id: string) {
    return userMap.get(id)?.full_name ?? "Pegawai tidak ditemukan";
  }

  function getDivisionName(userId: string) {
    const divisionId = userMap.get(userId)?.division_id;

    if (!divisionId) return "Tidak memiliki divisi";

    return divisionMap.get(divisionId) ?? "Divisi tidak ditemukan";
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <main className="min-w-0 flex-1">
        <header className="border-b border-slate-200 bg-white px-6 py-5 lg:px-9">
          <h1 className="text-lg font-bold text-slate-800">
            Riwayat Transfer
          </h1>

          <p className="mt-1 text-xs text-slate-500">
            Pantau riwayat perpindahan penanganan tiket.
          </p>
        </header>

        <section className="space-y-6 p-6 lg:p-9">
          <div>
            <p className="text-sm font-semibold text-blue-600">
              Monitoring
            </p>

            <h2 className="mt-2 text-2xl font-bold text-slate-800">
              Riwayat Transfer Tiket
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Terdapat {transferRows.length} riwayat transfer tiket.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
            <ClipboardList size={20} className="shrink-0" />

            <p>
              Halaman ini hanya digunakan untuk memantau riwayat
              transfer. Proses transfer dilakukan langsung oleh
              petugas yang sedang menangani tiket.
            </p>
          </div>

          {transferRows.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
              <ArrowLeftRight
                size={32}
                className="mx-auto text-slate-400"
              />

              <p className="mt-3 font-semibold text-slate-700">
                Belum ada riwayat transfer
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Riwayat transfer tiket akan muncul di halaman ini.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-4">Tiket</th>
                      <th className="px-5 py-4">Dari Petugas</th>
                      <th className="px-5 py-4">Ke Petugas</th>
                      <th className="px-5 py-4">Dilakukan Oleh</th>
                      <th className="px-5 py-4">Alasan Transfer</th>
                      <th className="px-5 py-4">Waktu</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {transferRows.map((item) => {
                      const ticket = ticketMap.get(item.ticket_id);

                      return (
                        <tr key={item.id} className="align-top">
                          <td className="px-5 py-4">
                            {ticket ? (
                              <Link
                                href={`/dashboard/tickets/${ticket.id}`}
                                className="font-semibold text-blue-600 hover:text-blue-800"
                              >
                                {ticket.ticket_number}
                              </Link>
                            ) : (
                              <span className="text-slate-500">
                                Tiket tidak ditemukan
                              </span>
                            )}

                            {ticket && (
                              <p className="mt-1 max-w-[180px] text-xs text-slate-500">
                                {ticket.subject}
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <p className="font-medium text-slate-700">
                              {getEmployeeName(item.from_helpdesk_id!)}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {getDivisionName(item.from_helpdesk_id!)}
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-start gap-2">
                              <ArrowRight
                                size={16}
                                className="mt-0.5 shrink-0 text-blue-500"
                              />
                              <div>
                                <p className="font-medium text-slate-700">
                                  {getEmployeeName(item.to_helpdesk_id)}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                  {getDivisionName(item.to_helpdesk_id)}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4 text-slate-700">
                            {getEmployeeName(item.assigned_by_user_id)}
                          </td>

                          <td className="max-w-[220px] px-5 py-4 text-slate-600">
                            {item.assignment_note || "-"}
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                            {new Date(item.assigned_at).toLocaleString(
                              "id-ID",
                              {
                                dateStyle: "medium",
                                timeStyle: "short",
                                timeZone: "Asia/Jakarta",
                              }
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <footer className="pb-4 text-center text-xs text-slate-400">
            © 2026 PT Informatics OASE · Ticketing System
          </footer>
        </section>
      </main>
    </div>
  );
}
