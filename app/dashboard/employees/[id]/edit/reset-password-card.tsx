"use client";

import { useState, type FormEvent } from "react";
import { KeyRound, RefreshCw, Copy, Check } from "lucide-react";
import { resetEmployeePasswordAction } from "../../actions";
import {
  PASSWORD_REQUIREMENTS_TEXT,
  validatePasswordStrength,
} from "@/lib/password-validation";

type Props = {
  employeeId: string;
  employeeName: string;
};

function generateRandomPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%";
  const all = upper + lower + digits + symbols;

  const array = new Uint32Array(length);
  crypto.getRandomValues(array);

  const chars = [
    upper[array[0] % upper.length],
    lower[array[1] % lower.length],
    digits[array[2] % digits.length],
    symbols[array[3] % symbols.length],
  ];

  for (let i = 4; i < length; i++) {
    chars.push(all[array[i] % all.length]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = array[i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}

export default function ResetEmployeePasswordCard({
  employeeId,
  employeeName,
}: Props) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [requireChangeOnLogin, setRequireChangeOnLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleGenerate = () => {
    const generated = generateRandomPassword(12);
    setNewPassword(generated);
    setConfirmPassword(generated);
    setShowPassword(true);
    setCopied(false);
    setError("");
    setSuccess("");
  };

  const handleCopy = async () => {
    if (!newPassword) return;
    try {
      await navigator.clipboard.writeText(newPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan jika clipboard API tidak tersedia
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const passwordError = validatePasswordStrength(newPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    setLoading(true);

    try {
      const result = await resetEmployeePasswordAction(
        employeeId,
        newPassword,
        requireChangeOnLogin
      );

      if (!result.success) {
        setError(result.message);
        return;
      }

      setSuccess(result.message);
    } catch {
      setError("Terjadi kesalahan saat menghubungi server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto mt-6 w-full max-w-3xl space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <KeyRound size={19} />
          </div>

          <div>
            <h3 className="font-semibold text-slate-800">
              Ganti Password Pegawai
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Atur ulang password login untuk{" "}
              <span className="font-semibold text-slate-700">
                {employeeName}
              </span>
              .
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          <RefreshCw size={14} />
          Buat Acak
        </button>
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="admin-new-password"
            className="mb-2 block text-sm font-medium text-slate-700"
          >
            Password Baru *
          </label>

          <div className="relative">
            <input
              id="admin-new-password"
              type={showPassword ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              maxLength={128}
              required
              placeholder="Minimal 8 karakter"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 pr-24 text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />

            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
              {newPassword && (
                <button
                  type="button"
                  onClick={handleCopy}
                  title="Salin password"
                  className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  {copied ? (
                    <Check size={14} className="text-emerald-600" />
                  ) : (
                    <Copy size={14} />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="px-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800"
              >
                {showPassword ? "Tutup" : "Lihat"}
              </button>
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-confirm-password"
            className="mb-2 block text-sm font-medium text-slate-700"
          >
            Konfirmasi Password Baru *
          </label>

          <input
            id="admin-confirm-password"
            type={showPassword ? "text" : "password"}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            minLength={8}
            maxLength={128}
            required
            placeholder="Ulangi password baru"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </div>

      <p className="text-xs text-slate-400">
        {PASSWORD_REQUIREMENTS_TEXT}
      </p>

      <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={requireChangeOnLogin}
          onChange={(e) => setRequireChangeOnLogin(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
        />
        <span>
          Wajibkan pegawai mengganti password ini saat login berikutnya
        </span>
      </label>

      <div className="flex justify-end border-t border-slate-100 pt-4">
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-[#102C46] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Menyimpan..." : "Simpan Password Baru"}
        </button>
      </div>
    </form>
  );
}
