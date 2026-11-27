"use server";

import { revalidatePath } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const AVATAR_BUCKET = "avatars";
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type ProfileActionResult =
  | {
      success: true;
      message: string;
      avatarUrl?: string | null;
    }
  | {
      success: false;
      message: string;
    };

async function getAuthenticatedActiveUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false as const,
      error: "Sesi login tidak ditemukan. Silakan login kembali.",
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, role, is_active, address")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active) {
    return {
      ok: false as const,
      error: "Profil tidak ditemukan atau akun tidak aktif.",
    };
  }

  return { ok: true as const, user, profile };
}

async function ensureAvatarBucket(admin: ReturnType<typeof createAdminClient>) {
  const { data: existingBucket } = await admin.storage.getBucket(AVATAR_BUCKET);

  if (existingBucket) {
    return;
  }

  const { error } = await admin.storage.createBucket(AVATAR_BUCKET, {
    public: true,
    fileSizeLimit: MAX_AVATAR_BYTES,
    allowedMimeTypes: Object.keys(ALLOWED_MIME_EXTENSIONS),
  });

  if (error && !error.message.toLowerCase().includes("already exists")) {
    throw new Error(`Gagal menyiapkan penyimpanan foto: ${error.message}`);
  }
}

async function clearUserAvatarObjects(
  admin: ReturnType<typeof createAdminClient>,
  userId: string
) {
  const { data: files, error } = await admin.storage
    .from(AVATAR_BUCKET)
    .list(userId);

  if (error || !files || files.length === 0) {
    return;
  }

  const paths = files.map((file) => `${userId}/${file.name}`);
  await admin.storage.from(AVATAR_BUCKET).remove(paths);
}

async function syncAvatarUrl(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  currentMetadata: Record<string, unknown> | undefined,
  avatarUrl: string | null
) {
  const { error: authUpdateError } = await admin.auth.admin.updateUserById(
    userId,
    {
      user_metadata: {
        ...(currentMetadata ?? {}),
        avatar_url: avatarUrl,
      },
    }
  );

  if (authUpdateError) {
    throw new Error(`Gagal menyimpan foto profil: ${authUpdateError.message}`);
  }

  // Sinkronkan ke kolom profiles.avatar_url jika migrasi kolom sudah diterapkan.
  const { error: profileUpdateError } = await admin
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("id", userId);

  if (
    profileUpdateError &&
    profileUpdateError.code !== "PGRST204" &&
    profileUpdateError.code !== "42703"
  ) {
    throw new Error(
      `Gagal memperbarui kolom foto profil: ${profileUpdateError.message}`
    );
  }
}

function revalidateDashboardRoutes() {
  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/profile");
}

export async function updateProfileAction(
  formData: FormData
): Promise<ProfileActionResult> {
  try {
    const auth = await getAuthenticatedActiveUser();
    if (!auth.ok) {
      return { success: false, message: auth.error };
    }

    const fullName = String(formData.get("full_name") ?? "").trim();
    const address = String(formData.get("address") ?? "").trim();

    if (!fullName) {
      return { success: false, message: "Nama lengkap wajib diisi." };
    }

    if (fullName.length > 150) {
      return {
        success: false,
        message: "Nama lengkap maksimal 150 karakter.",
      };
    }

    if (address.length > 2000) {
      return {
        success: false,
        message: "Alamat maksimal 2000 karakter.",
      };
    }

    const admin = createAdminClient();

    const { error: updateError } = await admin
      .from("profiles")
      .update({
        full_name: fullName,
        address: address || null,
      })
      .eq("id", auth.user.id);

    if (updateError) {
      return {
        success: false,
        message: `Gagal memperbarui profil: ${updateError.message}`,
      };
    }

    revalidateDashboardRoutes();

    return {
      success: true,
      message: "Data profil berhasil diperbarui.",
    };
  } catch (error) {
    console.error("Update profile error:", error);
    return {
      success: false,
      message: "Terjadi kesalahan saat memperbarui profil.",
    };
  }
}

export async function uploadAvatarAction(
  formData: FormData
): Promise<ProfileActionResult> {
  try {
    const auth = await getAuthenticatedActiveUser();
    if (!auth.ok) {
      return { success: false, message: auth.error };
    }

    const file = formData.get("avatar");

    if (!(file instanceof File) || file.size === 0) {
      return { success: false, message: "Pilih file foto terlebih dahulu." };
    }

    const ext = ALLOWED_MIME_EXTENSIONS[file.type];
    if (!ext) {
      return {
        success: false,
        message: "Format foto harus JPG, PNG, atau WEBP.",
      };
    }

    if (file.size > MAX_AVATAR_BYTES) {
      return {
        success: false,
        message: "Ukuran foto maksimal 2 MB.",
      };
    }

    const admin = createAdminClient();
    await ensureAvatarBucket(admin);

    const filePath = `${auth.user.id}/avatar-${Date.now()}.${ext}`;
    const fileBuffer = Buffer.from(await file.arrayBuffer());

    await clearUserAvatarObjects(admin, auth.user.id);

    const { error: uploadError } = await admin.storage
      .from(AVATAR_BUCKET)
      .upload(filePath, fileBuffer, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      return {
        success: false,
        message: `Gagal mengunggah foto profil: ${uploadError.message}`,
      };
    }

    const { data: publicUrlData } = admin.storage
      .from(AVATAR_BUCKET)
      .getPublicUrl(filePath);

    const avatarUrl = publicUrlData.publicUrl;

    await syncAvatarUrl(
      admin,
      auth.user.id,
      auth.user.user_metadata,
      avatarUrl
    );

    revalidateDashboardRoutes();

    return {
      success: true,
      message: "Foto profil berhasil diperbarui.",
      avatarUrl,
    };
  } catch (error) {
    console.error("Upload avatar error:", error);
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat mengunggah foto profil.",
    };
  }
}

export async function removeAvatarAction(): Promise<ProfileActionResult> {
  try {
    const auth = await getAuthenticatedActiveUser();
    if (!auth.ok) {
      return { success: false, message: auth.error };
    }

    const admin = createAdminClient();
    await ensureAvatarBucket(admin);
    await clearUserAvatarObjects(admin, auth.user.id);
    await syncAvatarUrl(admin, auth.user.id, auth.user.user_metadata, null);

    revalidateDashboardRoutes();

    return {
      success: true,
      message: "Foto profil berhasil dihapus.",
      avatarUrl: null,
    };
  } catch (error) {
    console.error("Remove avatar error:", error);
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat menghapus foto profil.",
    };
  }
}

export async function updateOwnPasswordAction(
  formData: FormData
): Promise<ProfileActionResult> {
  try {
    const auth = await getAuthenticatedActiveUser();
    if (!auth.ok) {
      return { success: false, message: auth.error };
    }

    const currentPassword = String(formData.get("currentPassword") ?? "");
    const newPassword = String(formData.get("newPassword") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (!currentPassword || !newPassword || !confirmPassword) {
      return {
        success: false,
        message: "Semua kolom password wajib diisi.",
      };
    }

    if (newPassword.length < 8) {
      return {
        success: false,
        message: "Password baru minimal 8 karakter.",
      };
    }

    if (newPassword.length > 128) {
      return {
        success: false,
        message: "Password baru maksimal 128 karakter.",
      };
    }

    if (newPassword !== confirmPassword) {
      return {
        success: false,
        message: "Konfirmasi password baru tidak cocok.",
      };
    }

    if (currentPassword === newPassword) {
      return {
        success: false,
        message: "Password baru tidak boleh sama dengan password saat ini.",
      };
    }

    const email = auth.user.email;
    if (!email) {
      return {
        success: false,
        message: "Email akun tidak ditemukan.",
      };
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return {
        success: false,
        message: "Konfigurasi Supabase belum lengkap.",
      };
    }

    // Verifikasi password saat ini tanpa mengubah cookie sesi yang aktif.
    const verifier = createSupabaseClient(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });

    const { error: signInError } = await verifier.auth.signInWithPassword({
      email,
      password: currentPassword,
    });

    if (signInError) {
      return {
        success: false,
        message: "Password saat ini tidak sesuai.",
      };
    }

    const admin = createAdminClient();
    const { error: updatePasswordError } =
      await admin.auth.admin.updateUserById(auth.user.id, {
        password: newPassword,
      });

    if (updatePasswordError) {
      return {
        success: false,
        message: `Gagal memperbarui password: ${updatePasswordError.message}`,
      };
    }

    return {
      success: true,
      message: "Password berhasil diperbarui.",
    };
  } catch (error) {
    console.error("Update own password error:", error);
    return {
      success: false,
      message: "Terjadi kesalahan saat memperbarui password.",
    };
  }
}
