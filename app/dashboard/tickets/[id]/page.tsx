
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  UserRound,
  ClipboardList,
  Clock,
  ArrowRightLeft,
  Paperclip,
  Download,
  ExternalLink,
  FileText,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { parseTicketPriority, priorityConfig } from "@/lib/ticket-priority";
import { parseTicketAttachments, formatFileSize } from "@/lib/ticket-attachments";
import AssignTicketForm from "./assign-ticket-form";
import RequestTransferForm from "./request-transfer-form";
import TicketHandlingPanel from "./ticket-handling-panel";

const TECHNICAL_DIVISION =
  "Teknik Pemeliharaan Sistem Aplikasi & Jaringan";

const statusConfig: Record<string, { label: string; style: string }> = {
  new: {
    label: "Baru",
    style: "bg-blue-50 text-blue-700",
  },
  assigned: {
    label: "Ditugaskan",
    style: "bg-purple-50 text-purple-700",
  },
  in_progress: {
    label: "Dalam Proses",
    style: "bg-amber-50 text-amber-700",
  },
  resolved: {
    label: "Selesai Ditangani",
    style: "bg-emerald-50 text-emerald-700",
  },
  closed: {
    label: "Ditutup",
    style: "bg-slate-100 text-slate-600",
  },
};

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  direktur: "Direktur",
  manager: "Manager",
  staff: "Staff",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">Memuat detail tiket...</p>
    </div>
  );
}

export default function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <TicketDetailContent params={params} />
    </Suspense>
  );
}

async function TicketDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();

  const { id } = await params;
  const supabase = await createClient();

  // Memeriksa session pengguna.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  // Memeriksa profil pengguna.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role, is_active, division_id")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    !["super_admin", "direktur", "manager", "staff"].includes(
      profile.role
    )
  ) {
    redirect("/dashboard");
  }

  // Mengambil tiket. RLS database menentukan hak akses tiket.
  const { data: ticket, error: ticketError } = await supabase
    .from("tickets")
    .select(
      "id, ticket_number, created_by_user_id, current_helpdesk_id, subject, description, status, created_at, updated_at"
    )
    .eq("id", id)
    .maybeSingle();

  if (ticketError) {
    throw new Error(`Gagal mengambil tiket: ${ticketError.message}`);
  }

  if (!ticket) notFound();

  // Mengambil riwayat dan data pendukung.
  const [
    assignmentResult,
    updateResult,
    statusResult,
    profilesResult,
    divisionsResult,
    waitingTicketsResult,
  ] = await Promise.all([
    supabase
      .from("ticket_assignments")
      .select("*")
      .eq("ticket_id", id)
      .order("assigned_at", { ascending: true }),

    supabase
      .from("ticket_updates")
      .select("*")
      .eq("ticket_id", id)
      .order("created_at", { ascending: false }),

    supabase
      .from("ticket_status_history")
      .select("*")
      .eq("ticket_id", id)
      .order("changed_at", { ascending: true }),

    supabase
      .from("profiles")
      .select("id, full_name, role, is_active, division_id"),

    supabase
      .from("divisions")
      .select("id, division_name, is_active"),

    // Mengambil antrean terdepan dan seluruh tiket berstatus 'new'
    ticket.status === "new"
      ? supabase
          .from("tickets")
          .select("id, ticket_number, created_at")
          .eq("status", "new")
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [] }),
  ]);

  const allWaiting = waitingTicketsResult.data ?? [];
  const currentTicketIndex = allWaiting.findIndex((t) => t.id === ticket.id);
  const queuePosition = currentTicketIndex !== -1 ? currentTicketIndex + 1 : null;
  const firstWaitingTicket = allWaiting.length > 0 ? allWaiting[0] : null;

  // Cek prioritas tiket dan lampiran kendala
  const { attachments, cleanDescription: rawDescriptionWithoutAttachments } =
    parseTicketAttachments(ticket.description);

  const { priority: ticketPriority, cleanDescription } = parseTicketPriority(
    (ticket as unknown as { priority?: string }).priority,
    rawDescriptionWithoutAttachments
  );
  const isUrgent = ticketPriority === "urgent";

  // Strict FIFO: jika tiket ini bukan urutan pertama dan bukan urgent, maka kunci tombol ambil tiket
  const isQueueLocked =
    ticket.status === "new" &&
    !isUrgent &&
    queuePosition !== null &&
    queuePosition > 1 &&
    firstWaitingTicket !== null;

  const lockingTicketNumber = isQueueLocked && firstWaitingTicket
    ? firstWaitingTicket.ticket_number
    : null;

  const dataError = [
    assignmentResult.error,
    updateResult.error,
    statusResult.error,
    profilesResult.error,
    divisionsResult.error,
  ].find((error) => error !== null);

  if (dataError) {
    throw new Error(
      `Gagal mengambil data detail: ${dataError.message}`
    );
  }

  const assignments = assignmentResult.data ?? [];
  const updates = updateResult.data ?? [];
  const statusHistory = statusResult.data ?? [];
  const profiles = profilesResult.data ?? [];
  const divisions = divisionsResult.data ?? [];

  // Mencari Divisi Teknik.
  const technicalDivision = divisions.find(
    (item) =>
      item.division_name === TECHNICAL_DIVISION &&
      item.is_active
  );

  // Memeriksa apakah pengguna merupakan Manager/Staff aktif Divisi Teknik.
  const isTechnicalHandler =
    profile.is_active &&
    ["manager", "staff"].includes(profile.role) &&
    profile.division_id === technicalDivision?.id;

  // Daftar petugas aktif Divisi Teknik.
  const activeTechnicalHandlers = profiles
    .filter(
      (item) =>
        item.is_active &&
        ["manager", "staff"].includes(item.role) &&
        item.division_id === technicalDivision?.id
    )
    .map((item) => ({
      id: item.id,
      full_name: item.full_name,
      role: item.role,
    }));

  const profileMap = new Map(
    profiles.map((item) => [item.id, item])
  );

  const divisionMap = new Map(
    divisions.map((item) => [item.id, item.division_name])
  );

  const creator = profileMap.get(ticket.created_by_user_id);

  const currentHandler = ticket.current_helpdesk_id
    ? profileMap.get(ticket.current_helpdesk_id)
    : null;

  const currentHandlerDivision = currentHandler?.division_id
    ? divisionMap.get(currentHandler.division_id)
    : null;

  const status = statusConfig[ticket.status] ?? {
    label: ticket.status,
    style: "bg-slate-100 text-slate-600",
  };

  // Hak untuk mengambil tiket dari antrean.
  const canClaimTicket =
    isTechnicalHandler &&
    ticket.status === "new" &&
    !ticket.current_helpdesk_id;

  // Hak untuk memperbarui penanganan tiket.
  const canHandleTicket =
    isTechnicalHandler &&
    ticket.current_helpdesk_id === user.id &&
    ["assigned", "in_progress", "resolved", "closed"].includes(
      ticket.status
    );

  // Hak untuk mentransfer tiket secara langsung.
  const canTransferTicket =
    isTechnicalHandler &&
    ticket.current_helpdesk_id === user.id &&
    ["assigned", "in_progress"].includes(ticket.status);

  // Riwayat perkembangan penanganan.
  const handlingTimeline = [
    ...updates.map((item) => {
      const { attachments: noteAttachments, cleanDescription: noteText } =
        parseTicketAttachments(item.progress_description);
      return {
        id: `update-${item.id}`,
        type: "update" as const,
        description: noteText,
        attachments: noteAttachments,
        authorId: item.author_user_id,
        date: item.created_at,
      };
    }),

    ...statusHistory.map((item) => ({
      id: `status-${item.id}`,
      type: "status" as const,
      description: item.previous_status
        ? `${
            statusConfig[item.previous_status]?.label ??
            item.previous_status
          } → ${
            statusConfig[item.new_status]?.label ??
            item.new_status
          }`
        : statusConfig[item.new_status]?.label ??
          item.new_status,
      attachments: [],
      authorId: item.changed_by_user_id,
      date: item.changed_at,
    })),
  ].sort(
    (a, b) =>
      new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  // Riwayat transfer berasal dari perpindahan petugas.
  const transferHistory = assignments.filter(
    (item) => item.from_helpdesk_id !== null
  );

  return (
    <main className="min-h-screen bg-slate-100">
      {/* HEADER */}
      <header className="border-b border-slate-200 bg-white px-6 py-5 lg:px-10">
        <Link
          href="/dashboard/tickets"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={17} />
          Kembali ke Daftar Tiket
        </Link>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold text-blue-600">
                DETAIL TIKET
              </p>
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${
                  priorityConfig[ticketPriority].badgeClass
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    priorityConfig[ticketPriority].dotClass
                  }`}
                />
                Prioritas {priorityConfig[ticketPriority].label}
              </span>
            </div>

            <h1 className="mt-1 text-2xl font-bold text-slate-800">
              {ticket.ticket_number}
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Dibuat pada {formatDate(ticket.created_at)}
            </p>
          </div>

          <span
            className={`rounded-full px-4 py-2 text-sm font-semibold ${status.style}`}
          >
            {status.label}
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 p-6 lg:p-9">
        {/* BANNER POSISI ANTREAN (HANYA UNTUK PEMBUAT TIKET SAAT STATUS MASIH 'NEW') */}
        {ticket.status === "new" && queuePosition !== null && ticket.created_by_user_id === user.id && (
          <div className="flex flex-col gap-4 rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600 font-bold text-white shadow-md shadow-blue-500/20">
                <Clock size={24} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-800">
                    Tiket Anda Sedang Mengantre
                  </h3>
                  <span className="rounded-full bg-blue-600 px-3 py-0.5 text-xs font-bold text-white">
                    Antrean #{queuePosition}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {queuePosition === 1 ? (
                    <>Tiket Anda berada di urutan terdepan dan akan segera diambil oleh petugas teknik.</>
                  ) : (
                    <>
                      Terdapat <strong className="text-slate-800">{queuePosition - 1} tiket</strong> di
                      depan Anda. Urutan antrean otomatis maju saat tiket sebelumnya mulai ditangani.
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-blue-200/60 bg-white/80 px-4 py-2.5 text-center shadow-xs backdrop-blur-xs">
              <p className="text-xs font-medium text-slate-500">Posisi Antrean</p>
              <p className="text-2xl font-black text-blue-700">#{queuePosition}</p>
            </div>
          </div>
        )}
        {/* INFORMASI TIKET */}
        <section className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <h2 className="text-lg font-bold text-slate-800">
              Informasi Tiket
            </h2>

            <div className="mt-6">
              <p className="text-xs font-semibold uppercase text-slate-400">
                Perihal
              </p>

              <h3 className="mt-2 text-xl font-bold text-slate-800">
                {ticket.subject}
              </h3>
            </div>

            <div className="mt-6">
              <p className="text-xs font-semibold uppercase text-slate-400">
                Deskripsi
              </p>

              <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-600">
                {cleanDescription}
              </p>
            </div>

            {/* LAMPIRAN KENDALA */}
            {attachments.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-6">
                <div className="flex items-center gap-2">
                  <Paperclip size={16} className="text-slate-400" />
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Lampiran Kendala ({attachments.length})
                  </p>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {attachments.map((file, idx) => {
                    const isImg = file.type?.startsWith("image/");
                    return (
                      <div
                        key={idx}
                        className="group flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60 p-3 transition hover:border-blue-300 hover:bg-blue-50/30"
                      >
                        <div className="flex items-start gap-3">
                          {isImg ? (
                            <a
                              href={file.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="relative block h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={file.url}
                                alt={file.name}
                                className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                              />
                            </a>
                          ) : (
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-blue-600">
                              <FileText size={24} />
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <p
                              className="truncate text-xs font-semibold text-slate-800"
                              title={file.name}
                            >
                              {file.name}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {formatFileSize(file.size)}
                            </p>
                            <span className="mt-1 inline-block rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 uppercase">
                              {file.name.split(".").pop() || "file"}
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-200/60 pt-2 text-xs">
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-800"
                          >
                            <ExternalLink size={13} />
                            <span>Buka</span>
                          </a>
                          <span className="text-slate-300">•</span>
                          <a
                            href={file.url}
                            download={file.name}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
                          >
                            <Download size={13} />
                            <span>Unduh</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            {/* PEMBUAT TIKET */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                  <UserRound size={20} />
                </div>

                <div>
                  <p className="text-xs text-slate-400">
                    Pembuat Tiket
                  </p>
                  <p className="font-semibold text-slate-800">
                    {creator?.full_name ?? "-"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {creator
                      ? roleLabels[creator.role] ?? creator.role
                      : ""}
                  </p>
                </div>
              </div>
            </div>

            {/* PETUGAS PENANGANAN */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-purple-50 p-3 text-purple-600">
                  <ClipboardList size={20} />
                </div>

                <div>
                  <p className="text-xs text-slate-400">
                    Petugas Penanganan
                  </p>
                  <p className="font-semibold text-slate-800">
                    {currentHandler?.full_name ?? "Belum diambil"}
                  </p>
                  {currentHandler && (
                    <p className="text-xs text-slate-500">
                      {roleLabels[currentHandler.role] ??
                        currentHandler.role}
                    </p>
                  )}
                </div>
              </div>

              {currentHandlerDivision && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <p className="text-xs text-slate-400">
                    Unit Kerja
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-700">
                    {currentHandlerDivision}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* FORM AMBIL TIKET */}
        {canClaimTicket && (
          <AssignTicketForm
            ticketId={ticket.id}
            isQueueLocked={isQueueLocked}
            lockingTicketNumber={lockingTicketNumber}
            isUrgent={isUrgent}
          />
        )}

        {/* PANEL PENANGANAN */}
        {canHandleTicket && (
          <TicketHandlingPanel
            ticketId={ticket.id}
            status={ticket.status}
          />
        )}

        {/* FORM TRANSFER */}
        {canTransferTicket && (
          <RequestTransferForm
            ticketId={ticket.id}
            handlers={activeTechnicalHandlers.filter(
              (handler) => handler.id !== user.id
            )}
          />
        )}

        {/* RIWAYAT PENUGASAN */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <ClipboardList className="text-blue-600" size={21} />
            <h2 className="font-bold text-slate-800">
              Riwayat Penugasan
            </h2>
          </div>

          {assignments.length === 0 ? (
            <p className="mt-5 text-sm text-slate-400">
              Tiket belum memiliki riwayat penugasan.
            </p>
          ) : (
            <div className="mt-6 space-y-5">
              {assignments.map((item) => (
                <div
                  key={item.id}
                  className="flex gap-4 border-l-2 border-blue-200 pl-5"
                >
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-800">
                      {item.from_helpdesk_id
                        ? profileMap.get(item.from_helpdesk_id)
                            ?.full_name
                        : "Penugasan Awal"}
                      {item.from_helpdesk_id && " → "}
                      {profileMap.get(item.to_helpdesk_id)
                        ?.full_name ?? "-"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Dilakukan oleh:{" "}
                      {profileMap.get(item.assigned_by_user_id)
                        ?.full_name ?? "-"}
                    </p>

                    {item.assignment_note && (
                      <p className="mt-2 text-sm text-slate-600">
                        {item.assignment_note}
                      </p>
                    )}

                    <p className="mt-2 text-xs text-slate-400">
                      {formatDate(item.assigned_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* RIWAYAT TRANSFER */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <ArrowRightLeft className="text-blue-600" size={21} />
            <h2 className="font-bold text-slate-800">
              Riwayat Transfer
            </h2>
          </div>

          {transferHistory.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">
              Belum ada riwayat transfer tiket.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {transferHistory.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-100 p-4"
                >
                  <p className="text-sm font-semibold text-slate-700">
                    {profileMap.get(item.from_helpdesk_id)
                      ?.full_name ?? "-"}
                    {" → "}
                    {profileMap.get(item.to_helpdesk_id)
                      ?.full_name ?? "-"}
                  </p>

                  <p className="mt-2 text-sm text-slate-600">
                    Dilakukan oleh:{" "}
                    {profileMap.get(item.assigned_by_user_id)
                      ?.full_name ?? "-"}
                  </p>

                  {item.assignment_note && (
                    <p className="mt-2 text-sm text-slate-600">
                      Alasan: {item.assignment_note}
                    </p>
                  )}

                  <p className="mt-2 text-xs text-slate-400">
                    {formatDate(item.assigned_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* PERKEMBANGAN PENANGANAN */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <Clock className="text-blue-600" size={21} />
            <h2 className="font-bold text-slate-800">
              Perkembangan Penanganan
            </h2>
          </div>

          {handlingTimeline.length === 0 ? (
            <p className="mt-5 text-sm text-slate-400">
              Belum ada perkembangan penanganan.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {handlingTimeline.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl bg-slate-50 p-4"
                >
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-semibold ${
                      item.type === "status"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {item.type === "status"
                      ? "Perubahan Status"
                      : "Catatan Progres"}
                  </span>

                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {item.description}
                  </p>

                  {/* LAMPIRAN BUKTI PADA CATATAN PROGRES */}
                  {item.attachments && item.attachments.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2 pt-2 border-t border-slate-200/60">
                      {item.attachments.map((file, fileIdx) => {
                        const isImg = file.type?.startsWith("image/");
                        return (
                          <div
                            key={fileIdx}
                            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs"
                          >
                            {isImg ? (
                              <a
                                href={file.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="relative block h-7 w-7 shrink-0 overflow-hidden rounded border border-slate-200 bg-slate-50"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={file.url}
                                  alt={file.name}
                                  className="h-full w-full object-cover"
                                />
                              </a>
                            ) : (
                              <FileText size={15} className="text-blue-600" />
                            )}

                            <div className="flex flex-col">
                              <span className="max-w-[140px] truncate font-medium text-slate-800" title={file.name}>
                                {file.name}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {formatFileSize(file.size)}
                              </span>
                            </div>

                            <a
                              href={file.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ml-1 text-slate-400 hover:text-blue-600"
                              title="Buka lampiran"
                            >
                              <ExternalLink size={13} />
                            </a>
                            <a
                              href={file.url}
                              download={file.name}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-slate-400 hover:text-slate-700"
                              title="Unduh lampiran"
                            >
                              <Download size={13} />
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <p className="mt-3 text-xs text-slate-400">
                    {profileMap.get(item.authorId)?.full_name ?? "-"}
                    {" · "}
                    {formatDate(item.date)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* RIWAYAT STATUS */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-bold text-slate-800">
            Riwayat Status Tiket
          </h2>

          {statusHistory.length === 0 ? (
            <p className="mt-5 text-sm text-slate-400">
              Belum ada riwayat perubahan status.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {statusHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-4"
                >
                  <div className="mt-1 h-3 w-3 shrink-0 rounded-full bg-blue-600 ring-4 ring-blue-50" />

                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {item.previous_status
                        ? `${
                            statusConfig[item.previous_status]
                              ?.label ?? item.previous_status
                          } → `
                        : ""}
                      {statusConfig[item.new_status]?.label ??
                        item.new_status}
                    </p>

                    {item.change_note && (
                      <p className="mt-1 text-sm text-slate-600">
                        {item.change_note}
                      </p>
                    )}

                    <p className="mt-1 text-xs text-slate-500">
                      Oleh:{" "}
                      {profileMap.get(item.changed_by_user_id)
                        ?.full_name ?? "-"}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {formatDate(item.changed_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="pb-5 text-center text-xs text-slate-400">
          © 2026 PT Informatics OASE · Ticketing System
        </footer>
      </div>
    </main>
  );
}
