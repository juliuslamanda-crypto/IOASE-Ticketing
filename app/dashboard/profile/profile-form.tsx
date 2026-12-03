"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Camera,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
  Building2,
  BadgeInfo,
  Calendar,
} from "lucide-react";

import {
  removeAvatarAction,
  updateOwnPasswordAction,
  updateProfileAction,
  uploadAvatarAction,
} from "./actions";
import {
  PASSWORD_REQUIREMENTS_TEXT,
  validatePasswordStrength,
} from "@/lib/password-validation";

export type ProfileFormData = {
  fullName: string;
  email: string;
  roleLabel: string;
  divisionName: string | null;
  employeeNumber: string | null;
  position: string | null;
  address: string | null;
  isActive: boolean;
  createdAt: string;
  avatarUrl: string | null;
};

type BannerState = {
  type: "success" | "error";
  message: string;
} | null;

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100";

function StatusBanner({ banner }: { banner: BannerState }) {
  if (!banner) return null;

  return (
    <div
      role={banner.type === "error" ? "alert" : "status"}
      className={`rounded-xl border p-3.5 text-sm ${
        banner.type === "error"
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-emerald-200 bg-emerald-50 text-emerald-700"
      }`}
    >
      {banner.message}
    </div>
  );
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  minLength,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-medium text-slate-700"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={128}
          required
          className={`${inputClass} pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Sembunyikan password" : "Lihat password"}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600"
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

export default function ProfileForm({ profile }: { profile: ProfileFormData }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // State foto profil
  const [currentAvatarUrl, setCurrentAvatarUrl] = useState<string | null>(
    profile.avatarUrl
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarBanner, setAvatarBanner] = useState<BannerState>(null);

  // State informasi profil
  const [fullName, setFullName] = useState(profile.fullName);
  const [address, setAddress] = useState(profile.address ?? "");
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileBanner, setProfileBanner] = useState<BannerState>(null);

  // State ubah password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordBanner, setPasswordBanner] = useState<BannerState>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function clearSelectedFile() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleFileChange(file: File | undefined) {
    setAvatarBanner(null);

    if (!file) {
      clearSelectedFile();
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setAvatarBanner({
        type: "error",
        message: "Format foto harus JPG, PNG, atau WEBP.",
      });
      clearSelectedFile();
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarBanner({
        type: "error",
        message: "Ukuran foto maksimal 2 MB.",
      });
      clearSelectedFile();
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleUploadAvatar() {
    if (!selectedFile) return;

    setAvatarLoading(true);
    setAvatarBanner(null);

    try {
      const formData = new FormData();
      formData.set("avatar", selectedFile);

      const result = await uploadAvatarAction(formData);

      if (!result.success) {
        setAvatarBanner({ type: "error", message: result.message });
        return;
      }

      setCurrentAvatarUrl(result.avatarUrl ?? null);
      clearSelectedFile();
      setAvatarBanner({ type: "success", message: result.message });
      router.refresh();
    } catch {
      setAvatarBanner({
        type: "error",
        message: "Terjadi kesalahan saat mengunggah foto profil.",
      });
    } finally {
      setAvatarLoading(false);
    }
  }

  async function handleRemoveAvatar() {
    setAvatarLoading(true);
    setAvatarBanner(null);

    try {
      const result = await removeAvatarAction();

      if (!result.success) {
        setAvatarBanner({ type: "error", message: result.message });
        return;
      }

      setCurrentAvatarUrl(null);
      clearSelectedFile();
      setAvatarBanner({ type: "success", message: result.message });
      router.refresh();
    } catch {
      setAvatarBanner({
        type: "error",
        message: "Terjadi kesalahan saat menghapus foto profil.",
      });
    } finally {
      setAvatarLoading(false);
    }
  }

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileLoading(true);
    setProfileBanner(null);

    try {
      const formData = new FormData();
      formData.set("full_name", fullName);
      formData.set("address", address);

      const result = await updateProfileAction(formData);

      if (!result.success) {
        setProfileBanner({ type: "error", message: result.message });
        return;
      }

      setProfileBanner({ type: "success", message: result.message });
      router.refresh();
    } catch {
      setProfileBanner({
        type: "error",
        message: "Terjadi kesalahan saat menyimpan data profil.",
      });
    } finally {
      setProfileLoading(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordBanner(null);

    const passwordError = validatePasswordStrength(newPassword);
    if (passwordError) {
      setPasswordBanner({
        type: "error",
        message: passwordError,
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordBanner({
        type: "error",
        message: "Konfirmasi password baru tidak cocok.",
      });
      return;
    }

    setPasswordLoading(true);

    try {
      const formData = new FormData();
      formData.set("currentPassword", currentPassword);
      formData.set("newPassword", newPassword);
      formData.set("confirmPassword", confirmPassword);

      const result = await updateOwnPasswordAction(formData);

      if (!result.success) {
        setPasswordBanner({ type: "error", message: result.message });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordBanner({ type: "success", message: result.message });
    } catch {
      setPasswordBanner({
        type: "error",
        message: "Terjadi kesalahan saat memperbarui password.",
      });
    } finally {
      setPasswordLoading(false);
    }
  }

  const displayedAvatar = previewUrl ?? currentAvatarUrl;
  const initialLetter =
    (fullName.trim() || profile.fullName).charAt(0).toUpperCase() || "U";

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Kolom Kiri: Foto Profil & Ringkasan Akun */}
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-blue-50 bg-blue-50 text-3xl font-bold text-blue-700 shadow-sm">
              {displayedAvatar ? (
                <Image
                  src={displayedAvatar}
                  alt={`Foto profil ${fullName || profile.fullName}`}
                  width={112}
                  height={112}
                  unoptimized
                  className="h-full w-full object-cover"
                />
              ) : (
                initialLetter
              )}
            </div>

            <h2 className="mt-4 text-lg font-bold text-slate-800">
              {fullName.trim() || profile.fullName}
            </h2>
            <p className="mt-1 text-sm font-medium text-blue-600">
              {profile.roleLabel}
            </p>
            {profile.divisionName && (
              <p className="mt-1 text-xs text-slate-500">
                {profile.divisionName}
              </p>
            )}
          </div>

          <div className="mt-5 space-y-3">
            <StatusBanner banner={avatarBanner} />

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => handleFileChange(event.target.files?.[0])}
              className="hidden"
            />

            {selectedFile ? (
              <div className="space-y-2">
                <p className="truncate text-center text-xs text-slate-500">
                  Dipilih: {selectedFile.name}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleUploadAvatar}
                    disabled={avatarLoading}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Save size={16} />
                    {avatarLoading ? "Mengunggah..." : "Simpan Foto"}
                  </button>
                  <button
                    type="button"
                    onClick={clearSelectedFile}
                    disabled={avatarLoading}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
                  >
                    Batal
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={avatarLoading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Camera size={16} />
                  {currentAvatarUrl ? "Ganti Foto Profil" : "Unggah Foto Profil"}
                </button>

                {currentAvatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    disabled={avatarLoading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Trash2 size={16} />
                    {avatarLoading ? "Menghapus..." : "Hapus Foto"}
                  </button>
                )}
              </div>
            )}

            <p className="text-center text-xs text-slate-400">
              Format JPG, PNG, atau WEBP · Maksimal 2 MB
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Informasi Kepegawaian
          </h3>

          <dl className="mt-4 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Mail size={17} className="mt-0.5 shrink-0 text-slate-400" />
              <div className="min-w-0">
                <dt className="text-xs text-slate-400">Email</dt>
                <dd className="break-all font-medium text-slate-700">
                  {profile.email}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <ShieldCheck
                size={17}
                className="mt-0.5 shrink-0 text-slate-400"
              />
              <div>
                <dt className="text-xs text-slate-400">Peran & Status</dt>
                <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-medium text-slate-700">
                  <span>{profile.roleLabel}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      profile.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {profile.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Building2
                size={17}
                className="mt-0.5 shrink-0 text-slate-400"
              />
              <div>
                <dt className="text-xs text-slate-400">Unit Kerja</dt>
                <dd className="font-medium text-slate-700">
                  {profile.divisionName ?? "-"}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <BadgeInfo
                size={17}
                className="mt-0.5 shrink-0 text-slate-400"
              />
              <div>
                <dt className="text-xs text-slate-400">
                  NIP / Jabatan
                </dt>
                <dd className="font-medium text-slate-700">
                  {profile.employeeNumber || "-"} · {profile.position || "-"}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Calendar
                size={17}
                className="mt-0.5 shrink-0 text-slate-400"
              />
              <div>
                <dt className="text-xs text-slate-400">Terdaftar Sejak</dt>
                <dd className="font-medium text-slate-700">
                  {profile.createdAt}
                </dd>
              </div>
            </div>
          </dl>
        </section>
      </div>

      {/* Kolom Kanan: Form Edit Profil & Ubah Password */}
      <div className="space-y-6 lg:col-span-2">
        <form
          onSubmit={handleProfileSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <UserRound size={20} />
            </div>
            <div>
              <h3 className="font-bold text-slate-800">Data Pribadi</h3>
              <p className="text-xs text-slate-500">
                Perbarui nama tampilan dan alamat tinggal Anda.
              </p>
            </div>
          </div>

          <StatusBanner banner={profileBanner} />

          <div>
            <label
              htmlFor="full_name"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Nama Lengkap *
            </label>
            <input
              id="full_name"
              name="full_name"
              type="text"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              maxLength={150}
              required
              placeholder="Masukkan nama lengkap"
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="address"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Alamat Tinggal
            </label>
            <textarea
              id="address"
              name="address"
              rows={3}
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              maxLength={2000}
              placeholder="Masukkan alamat tinggal"
              className={inputClass}
            />
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={profileLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save size={16} />
              {profileLoading ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </form>

        <form
          onSubmit={handlePasswordSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <KeyRound size={20} />
            </div>
            <div>
              <h3 className="font-bold text-slate-800">Keamanan & Password</h3>
              <p className="text-xs text-slate-500">
                Ubah password akun Anda secara berkala untuk menjaga keamanan.
              </p>
            </div>
          </div>

          <StatusBanner banner={passwordBanner} />

          <PasswordInput
            id="currentPassword"
            label="Password Saat Ini"
            value={currentPassword}
            onChange={setCurrentPassword}
            placeholder="Masukkan password saat ini"
            autoComplete="current-password"
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <PasswordInput
              id="newPassword"
              label="Password Baru"
              value={newPassword}
              onChange={setNewPassword}
              placeholder="Minimal 8 karakter"
              autoComplete="new-password"
              minLength={8}
            />

            <PasswordInput
              id="confirmPassword"
              label="Konfirmasi Password Baru"
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="Ulangi password baru"
              autoComplete="new-password"
              minLength={8}
            />
          </div>

          <p className="text-xs text-slate-400">
            {PASSWORD_REQUIREMENTS_TEXT}
          </p>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={passwordLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#102C46] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <KeyRound size={16} />
              {passwordLoading ? "Memperbarui..." : "Perbarui Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
