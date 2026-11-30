
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createEmployeeAction } from "../actions";

type Division = {
  id: string;
  division_name: string;
};

type Props = {
  divisions: Division[];
};

export default function CreateEmployeeForm({ divisions }: Props) {
  const router = useRouter();

  const [role, setRole] = useState("staff");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setSuccess("");
    setTemporaryPassword("");

    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      const result = await createEmployeeAction(formData);

      if (!result.success) {
        setError(result.message);
        return;
      }

      setSuccess(result.message);
      setTemporaryPassword(result.temporaryPassword ?? "");
      form.reset();
      setRole("staff");
      router.refresh();
    } catch {
      setError("Terjadi kesalahan saat menghubungi server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
     className="mx-auto w-full max-w-3xl space-y-6 rounded-xl border border-slate-200 bg-white p-6"
    >
      <div>
        <h3 className="font-semibold text-slate-800">
          Informasi Pegawai
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Kolom bertanda * wajib diisi.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {temporaryPassword && (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-800">
            Password Sementara
          </p>
          <p className="text-xs text-amber-700">
            Salin dan berikan password ini kepada pegawai. Password hanya
            ditampilkan setelah akun berhasil dibuat.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="break-all rounded bg-white px-3 py-2 text-sm text-slate-800">
              {temporaryPassword}
            </code>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(temporaryPassword)}
              className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Salin Password
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Nama Lengkap *
          </label>
          <input
            name="full_name"
            required
            maxLength={150}
            placeholder="Masukkan nama lengkap"
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Email *
          </label>
          <input
            type="email"
            name="email"
            required
            maxLength={254}
            placeholder="nama@perusahaan.com"
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Peran *
          </label>
          <select
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none focus:border-blue-500"
          >
            <option value="direktur">Direktur</option>
            <option value="manager">Manager</option>
            <option value="staff">Staff</option>
            <option value="super_admin">Super Admin</option>
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Unit Kerja
          </label>

          {role === "direktur" ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Direksi (otomatis)
            </div>
          ) : role === "super_admin" ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
              Tidak memerlukan unit kerja
            </div>
          ) : (
            <select
              name="division_id"
              required
              defaultValue=""
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none focus:border-blue-500"
            >
              <option value="" disabled>
                Pilih unit kerja
              </option>
              {divisions
                .filter((division) => division.division_name !== "Direksi")
                .map((division) => (
                  <option key={division.id} value={division.id}>
                    {division.division_name}
                  </option>
                ))}
            </select>
          )}
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">
            NIP / Nomor Identitas
          </label>
          <input
            name="employee_number"
            maxLength={50}
            placeholder="Masukkan NIP"
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Jabatan
          </label>
          <input
            name="position"
            maxLength={150}
            placeholder="Masukkan jabatan"
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-blue-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Alamat Tinggal
          </label>
          <textarea
            name="address"
            rows={3}
            maxLength={2000}
            placeholder="Masukkan alamat tinggal"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
        <button
          type="button"
          onClick={() => router.push("/dashboard/employees")}
          className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          Batal
        </button>

        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Membuat Akun..." : "Buat Akun Pegawai"}
        </button>
      </div>
    </form>
  );
}
