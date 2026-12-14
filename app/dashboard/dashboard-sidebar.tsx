
"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Ticket,
  ClipboardList,
  ArrowLeftRight,
  Users,
  UserRound,
  LogOut,
  ChevronDown,
  Menu,
  X,
} from "lucide-react";

import { signOutAction } from "./actions";
import { WIDGET_STATUS_LIST } from "@/lib/ticket-status-pages";

type DashboardSidebarProps = {
  role: string;
  divisionName: string | null;
  fullName: string;
  avatarUrl: string | null;
};

const managementNavigation = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Daftar Tiket",
    href: "/dashboard/tickets",
    icon: Ticket,
  },
  {
    label: "Riwayat Transfer",
    href: "/dashboard/transfers",
    icon: ArrowLeftRight,
  },
  {
    label: "Manajemen Pegawai",
    href: "/dashboard/employees",
    icon: Users,
  },
];

const directorNavigation = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
];

const employeeNavigation = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Tiket Saya",
    href: "/dashboard/my-tickets",
    icon: Ticket,
  },
  {
    label: "Buat Tiket",
    href: "/dashboard/tickets/new",
    icon: ClipboardList,
  },
];

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  direktur: "Direktur",
  manager: "Manager",
  staff: "Staff",
};

export default function DashboardSidebar({
  role,
  divisionName,
  fullName,
  avatarUrl,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const isMyTicketsSection =
    pathname === "/dashboard/my-tickets" ||
    pathname.startsWith("/dashboard/my-tickets/") ||
    pathname.startsWith("/dashboard/status/");

  const [dropdownOverride, setDropdownOverride] = useState<{
    pathname: string;
    open: boolean;
  } | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isMyTicketsDropdownOpen =
    dropdownOverride?.pathname === pathname
      ? dropdownOverride.open
      : isMyTicketsSection;

  const isTechnicalDivision =
    divisionName ===
    "Teknik Pemeliharaan Sistem Aplikasi & Jaringan";

  const profileItem = {
    label: "Profil Saya",
    href: "/dashboard/profile",
    icon: UserRound,
  };

  const baseNavigation =
    role === "super_admin"
      ? managementNavigation
      : role === "direktur"
        ? directorNavigation
        : ["manager", "staff"].includes(role)
          ? [
              ...employeeNavigation,
              ...(isTechnicalDivision
                ? [
                    {
                      label: "Daftar Tiket",
                      href: "/dashboard/tickets",
                      icon: Ticket,
                    },
                  ]
                : []),
            ]
          : [];

  const navigation =
    baseNavigation.length > 0 ? [...baseNavigation, profileItem] : [];

  const roleLabel = roleLabels[role] ?? "Pengguna";
  const initialLetter = fullName.trim().charAt(0).toUpperCase() || "U";

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1">
      {navigation.map((item) => {
        const Icon = item.icon;

        if (item.href === "/dashboard/my-tickets") {
          return (
            <div key={item.href} className="space-y-1">
              <button
                type="button"
                onClick={() =>
                  setDropdownOverride({
                    pathname,
                    open: !isMyTicketsDropdownOpen,
                  })
                }
                aria-expanded={isMyTicketsDropdownOpen}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-3 text-sm font-medium transition ${
                  isMyTicketsSection
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-blue-700"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={18} />
                  {item.label}
                </span>

                <ChevronDown
                  size={16}
                  className={`transition-transform duration-200 ${
                    isMyTicketsDropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isMyTicketsDropdownOpen && (
                <div className="ml-5 space-y-1 border-l border-slate-200 pl-3">
                  {WIDGET_STATUS_LIST.map((statusItem) => {
                    const targetHref = `/dashboard/status/${statusItem.slug}`;
                    const subActive = pathname === targetHref;

                    return (
                      <Link
                        key={statusItem.slug}
                        href={targetHref}
                        onClick={onNavigate}
                        className={`block rounded-lg px-3 py-2 text-xs font-medium transition ${
                          subActive
                            ? "bg-blue-50 font-semibold text-blue-700"
                            : "text-slate-600 hover:bg-slate-50 hover:text-blue-700"
                        }`}
                      >
                        {statusItem.widgetLabel}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        }

        const active =
          pathname === item.href ||
          (item.href !== "/dashboard" &&
            pathname.startsWith(`${item.href}/`));

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition ${
              active
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-50 hover:text-blue-700"
            }`}
          >
            <Icon size={18} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const renderFooter = (onNavigate?: () => void) => (
    <div className="mt-auto border-t border-slate-200 p-5">
      <Link
        href="/dashboard/profile"
        onClick={onNavigate}
        className="-mx-2 flex items-center gap-3 rounded-xl p-2 transition hover:bg-slate-50"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-50 text-sm font-bold text-blue-700">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt={`Foto profil ${fullName}`}
              width={40}
              height={40}
              unoptimized
              className="h-full w-full object-cover"
            />
          ) : (
            initialLetter
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-700">
            {fullName}
          </p>
          <p className="text-xs text-slate-400">
            {roleLabel}
          </p>
        </div>
      </Link>

      <form action={signOutAction} className="mt-4">
        <button
          type="submit"
          className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600"
        >
          <LogOut size={18} />
          Logout
        </button>
      </form>

      <p className="mt-3 text-xs text-slate-400">
        © 2026 PT Informatics OASE
      </p>
    </div>
  );

  return (
    <>
      {/* MOBILE TOP BAR */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <Image
            src="/images/logo-icon.png"
            alt="Logo OASE Ticketing"
            width={32}
            height={32}
            className="h-8 w-8 shrink-0 rounded-lg object-contain"
          />
          <div>
            <p className="text-base font-bold leading-tight text-blue-700">
              OASE Ticketing
            </p>
            <p className="text-[11px] text-slate-400">
              Management System
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Buka menu navigasi"
          className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 hover:text-blue-700"
        >
          <Menu size={20} />
        </button>
      </div>

      {/* MOBILE DRAWER OVERLAY */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />

          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Image
                  src="/images/logo-icon.png"
                  alt="Logo OASE Ticketing"
                  width={32}
                  height={32}
                  className="h-8 w-8 shrink-0 rounded-lg object-contain"
                />
                <div>
                  <p className="text-base font-bold leading-tight text-blue-700">
                    OASE Ticketing
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Management System
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu navigasi"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-5">
              <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Menu Utama
              </p>
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </div>

            {renderFooter(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* DESKTOP SIDEBAR */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-6">
          <Image
            src="/images/logo-icon.png"
            alt="Logo OASE Ticketing"
            width={36}
            height={36}
            className="h-9 w-9 shrink-0 rounded-lg object-contain"
          />
          <div>
            <h1 className="text-lg font-bold leading-tight text-blue-700">
              OASE Ticketing
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">
              Management System
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Menu Utama
          </p>
          {renderNavLinks()}
        </div>

        {renderFooter()}
      </aside>
    </>
  );
}
