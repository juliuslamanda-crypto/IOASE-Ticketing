"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Power, UserCheck, AlertTriangle } from "lucide-react";

import { toggleEmployeeStatusAction } from "./actions";

export type EmployeeTableRow = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  divisionName: string;
  employeeNumber: string;
  position: string;
  isActive: boolean;
  mustChangePassword: boolean;
};

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  direktur: "Direktur",
  manager: "Manager",
  staff: "Staff",
};

export default function EmployeeTable({
  employees,
  currentUserId,
}: {
  employees: EmployeeTableRow[];
  currentUserId: string;
}) {
  const router = useRouter();

  const [confirmTarget, setConfirmTarget] = useState<EmployeeTableRow | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  async function handleToggleStatus() {
    if (!confirmTarget) return;

    setLoading(true);
    setErrorBanner(null);

    try {
      const nextStatus = !confirmTarget.isActive;
      const res = await toggleEmployeeStatusAction(
        confirmTarget.id,
        nextStatus
      );

      if (!res.success) {
        setErrorBanner(res.message);
        return;
      }

      setConfirmTarget(null);
      router.refresh();
    } catch {
      setErrorBanner("Terjadi kesalahan saat mengubah status pegawai.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {errorBanner && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorBanner}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-4">Nama Pegawai</th>
                <th className="px-5 py-4">Email</th>
                <th className="px-5 py-4">Peran</th>
                <th className="px-5 py-4">Unit Kerja</th>
                <th className="px-5 py-4">NIP</th>
                <th className="px-5 py-4">Jabatan</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-center">Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {employees.map((employee) => {
                const isSelf = employee.id === currentUserId;

                return (
                  <tr key={employee.id} className="align-middle hover:bg-slate-50/50">
                    <td className="px-5 py-4 font-semibold text-slate-700">
                      {employee.fullName}
                      {isSelf && (
                        <span className="ml-2 rounded bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                          Anda
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {employee.email}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {roleLabels[employee.role] ?? employee.role}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {employee.divisionName}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {employee.employeeNumber}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {employee.position}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            employee.isActive
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {employee.isActive ? "Aktif" : "Nonaktif"}
                        </span>

                        {employee.mustChangePassword && (
                          <span className="text-[11px] text-amber-600">
                            Menunggu ganti password
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <Link
                          href={`/dashboard/employees/${employee.id}/edit`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-blue-600"
                          title="Edit Pegawai"
                        >
                          <Pencil size={13} />
                          Edit
                        </Link>

                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => {
                              setErrorBanner(null);
                              setConfirmTarget(employee);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-sm transition ${
                              employee.isActive
                                ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            }`}
                            title={
                              employee.isActive
                                ? "Nonaktifkan Pegawai"
                                : "Aktifkan Pegawai"
                            }
                          >
                            {employee.isActive ? (
                              <>
                                <Power size={13} />
                                Nonaktifkan
                              </>
                            ) : (
                              <>
                                <UserCheck size={13} />
                                Aktifkan
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Konfirmasi Ubah Status */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  confirmTarget.isActive
                    ? "bg-amber-50 text-amber-600"
                    : "bg-emerald-50 text-emerald-600"
                }`}
              >
                <AlertTriangle size={22} />
              </div>

              <div>
                <h3 className="font-bold text-slate-800">
                  {confirmTarget.isActive
                    ? "Nonaktifkan Akun Pegawai?"
                    : "Aktifkan Kembali Akun Pegawai?"}
                </h3>
                <p className="text-xs text-slate-500">
                  {confirmTarget.fullName} ({confirmTarget.email})
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-600">
              {confirmTarget.isActive ? (
                <>
                  Pegawai ini <strong className="text-slate-800">tidak akan bisa login</strong> ke
                  aplikasi lagi hingga diaktifkan kembali. Riwayat tiket dan penanganan
                  yang pernah dilakukan <strong className="text-slate-800">tetap tersimpan aman</strong>.
                </>
              ) : (
                <>
                  Akun pegawai ini akan diaktifkan kembali sehingga dapat login dan mengakses sistem
                  sesuai dengan perannya.
                </>
              )}
            </p>

            <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                disabled={loading}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                Batal
              </button>

              <button
                type="button"
                onClick={handleToggleStatus}
                disabled={loading}
                className={`rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  confirmTarget.isActive
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {loading
                  ? "Memproses..."
                  : confirmTarget.isActive
                    ? "Ya, Nonaktifkan"
                    : "Ya, Aktifkan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
