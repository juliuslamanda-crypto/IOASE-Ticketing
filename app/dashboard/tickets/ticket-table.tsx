
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Search,
  SlidersHorizontal,
  Ticket,
} from "lucide-react";
import type { TicketListItem } from "./types";
import { priorityConfig } from "@/lib/ticket-priority";

type Props = {
  tickets: TicketListItem[];
  initialStatus?: string;
  title?: string;
  showCreatorColumn?: boolean;
  showStatusFilter?: boolean;
};

const statuses: Record<string, { label: string; style: string }> = {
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

export default function TicketTable({
  tickets,
  initialStatus = "all",
  title = "Daftar Tiket",
  showCreatorColumn = true,
  showStatusFilter = true,
}: Props) {
  const normalizedInitialStatus =
    initialStatus === "all" || initialStatus in statuses
      ? initialStatus
      : "all";

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(normalizedInitialStatus);
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [handlerFilter, setHandlerFilter] = useState("all");

  // Kumpulan unik petugas penanganan yang ada pada tiket
  const uniqueHandlers = useMemo(() => {
    const handlers = new Set<string>();
    tickets.forEach((t) => {
      if (t.handler_name) handlers.add(t.handler_name);
    });
    return Array.from(handlers).sort();
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      const keyword = search.toLowerCase();

      const matchesSearch =
        ticket.ticket_number.toLowerCase().includes(keyword) ||
        ticket.subject.toLowerCase().includes(keyword) ||
        ticket.creator_name.toLowerCase().includes(keyword);

      const matchesStatus =
        statusFilter === "all" || ticket.status === statusFilter;

      const matchesPriority =
        priorityFilter === "all" ||
        (ticket.priority ?? "medium") === priorityFilter;

      const matchesHandler =
        handlerFilter === "all"
          ? true
          : handlerFilter === "unassigned"
            ? !ticket.handler_name
            : ticket.handler_name === handlerFilter;

      return matchesSearch && matchesStatus && matchesPriority && matchesHandler;
    });
  }, [tickets, search, statusFilter, priorityFilter, handlerFilter]);

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(new Date(date));

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* FILTER */}
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-bold text-slate-800">
            {title}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Menampilkan {filteredTickets.length} dari {tickets.length} tiket
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* SEARCH */}
          <div className="relative min-w-[220px] flex-1 sm:w-64 sm:flex-initial">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                showCreatorColumn
                  ? "Cari nomor, perihal, pembuat..."
                  : "Cari nomor atau perihal..."
              }
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-blue-500"
            />
          </div>

          {/* STATUS FILTER */}
          {showStatusFilter && (
            <div className="relative">
              <SlidersHorizontal
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  color: "#1e293b",
                  backgroundColor: "#ffffff",
                  colorScheme: "light",
                }}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-7 text-xs font-medium !text-slate-800 outline-none focus:border-blue-500 sm:w-36"
              >
                <option
                  value="all"
                  style={{ color: "#1e293b", backgroundColor: "#ffffff" }}
                >
                  Semua Status
                </option>

                {Object.entries(statuses).map(([value, item]) => (
                  <option
                    key={value}
                    value={value}
                    style={{ color: "#1e293b", backgroundColor: "#ffffff" }}
                  >
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* PRIORITY FILTER */}
          <div className="relative">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              style={{
                color: "#1e293b",
                backgroundColor: "#ffffff",
                colorScheme: "light",
              }}
              className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2 px-3 pr-7 text-xs font-medium !text-slate-800 outline-none focus:border-blue-500 sm:w-36"
            >
              <option
                value="all"
                style={{ color: "#1e293b", backgroundColor: "#ffffff" }}
              >
                Semua Prioritas
              </option>
              <option
                value="urgent"
                style={{ color: "#991b1b", backgroundColor: "#ffffff", fontWeight: "bold" }}
              >
                🔴 Urgent
              </option>
              <option
                value="high"
                style={{ color: "#c2410c", backgroundColor: "#ffffff" }}
              >
                🟠 Tinggi (High)
              </option>
              <option
                value="medium"
                style={{ color: "#1d4ed8", backgroundColor: "#ffffff" }}
              >
                🔵 Sedang (Medium)
              </option>
              <option
                value="low"
                style={{ color: "#475569", backgroundColor: "#ffffff" }}
              >
                ⚪ Rendah (Low)
              </option>
            </select>
          </div>

          {/* HANDLER FILTER */}
          {uniqueHandlers.length > 0 && (
            <div className="relative">
              <select
                value={handlerFilter}
                onChange={(e) => setHandlerFilter(e.target.value)}
                style={{
                  color: "#1e293b",
                  backgroundColor: "#ffffff",
                  colorScheme: "light",
                }}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2 px-3 pr-7 text-xs font-medium !text-slate-800 outline-none focus:border-blue-500 sm:w-40"
              >
                <option
                  value="all"
                  style={{ color: "#1e293b", backgroundColor: "#ffffff" }}
                >
                  Semua Petugas
                </option>
                <option
                  value="unassigned"
                  style={{ color: "#64748b", backgroundColor: "#ffffff" }}
                >
                  Belum diambil
                </option>
                {uniqueHandlers.map((name) => (
                  <option
                    key={name}
                    value={name}
                    style={{ color: "#1e293b", backgroundColor: "#ffffff" }}
                  >
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* RESET FILTER BUTTON (JIKA ADA FILTER AKTIF) */}
          {((showStatusFilter && statusFilter !== "all") ||
            priorityFilter !== "all" ||
            handlerFilter !== "all" ||
            search) && (
            <button
              onClick={() => {
                setSearch("");
                setStatusFilter(showStatusFilter ? "all" : normalizedInitialStatus);
                setPriorityFilter("all");
                setHandlerFilter("all");
              }}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline px-2 py-1"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* TABLE */}
      {filteredTickets.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <Ticket size={42} className="mx-auto text-slate-300" />

          <h3 className="mt-4 font-semibold text-slate-700">
            Tiket tidak ditemukan
          </h3>

          <p className="mt-2 text-sm text-slate-400">
            Coba ubah kata kunci atau filter pencarian.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-4">Nomor Tiket</th>
                <th className="px-5 py-4">Perihal</th>
                <th className="px-5 py-4">Prioritas</th>
                {showCreatorColumn && (
                  <th className="px-5 py-4">Pembuat Tiket</th>
                )}
                <th className="px-5 py-4">Petugas Penanganan</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Tanggal</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {filteredTickets.map((ticket) => {
                const status = statuses[ticket.status] ?? {
                  label: ticket.status,
                  style: "bg-slate-100 text-slate-600",
                };

                return (
                  <tr key={ticket.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-4 font-semibold text-blue-700">
                      <Link
                        href={`/dashboard/tickets/${ticket.id}`}
                        className="hover:underline"
                      >
                        {ticket.ticket_number}
                      </Link>
                    </td>

                    <td className="max-w-52 px-5 py-4 font-medium text-slate-700">
                      <p className="truncate">{ticket.subject}</p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      {ticket.priority && (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${priorityConfig[ticket.priority].badgeClass
                            }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${priorityConfig[ticket.priority].dotClass
                              }`}
                          />
                          {priorityConfig[ticket.priority].label}
                        </span>
                      )}
                    </td>

                    {showCreatorColumn && (
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {ticket.creator_name}
                      </td>
                    )}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {ticket.handler_name ?? (
                        <span className="text-slate-400">
                          Belum diambil
                        </span>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${status.style}`}
                        >
                          {status.label}
                        </span>

                        {ticket.status === "new" && ticket.queue_position && (
                          <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800 shadow-sm">
                            Antrean #{ticket.queue_position}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
                      {formatDate(ticket.created_at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
