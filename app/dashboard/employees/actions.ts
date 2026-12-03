
"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { randomBytes } from "crypto";

type CreateEmployeeResult = {
  success: boolean;
  message: string;
  temporaryPassword?: string;
};

const allowedRoles = [
  "super_admin",
  "direktur",
  "manager",
  "staff",
] as const;

export async function createEmployeeAction(
  formData: FormData
): Promise<CreateEmployeeResult> {
  try {
    // 1. Memastikan pengguna adalah Super Admin aktif.
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        success: false,
        message: "Sesi login tidak ditemukan.",
      };
    }

    const { data: currentProfile, error: profileError } =
      await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", user.id)
        .maybeSingle();

    if (
      profileError ||
      !currentProfile ||
      !currentProfile.is_active ||
      currentProfile.role !== "super_admin"
    ) {
      return {
        success: false,
        message: "Kamu tidak memiliki akses untuk membuat akun pegawai.",
      };
    }

    // 2. Mengambil dan memvalidasi data formulir.
    const fullName = String(formData.get("full_name") ?? "").trim();
    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    const role = String(formData.get("role") ?? "");
    const selectedDivisionId = String(
      formData.get("division_id") ?? ""
    ).trim();
    const employeeNumber = String(
      formData.get("employee_number") ?? ""
    ).trim();
    const position = String(formData.get("position") ?? "").trim();
    const address = String(formData.get("address") ?? "").trim();

    if (!fullName || !email || !role) {
      return {
        success: false,
        message: "Nama, email, dan peran wajib diisi.",
      };
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return {
        success: false,
        message: "Format email tidak valid.",
      };
    }

    if (!allowedRoles.includes(role as (typeof allowedRoles)[number])) {
      return {
        success: false,
        message: "Peran pegawai tidak valid.",
      };
    }

    // 3. Menentukan unit kerja berdasarkan peran.
    const admin = createAdminClient();
    let divisionId: string | null = null;

    if (role === "direktur") {
      const { data: directorDivision, error } = await admin
        .from("divisions")
        .select("id")
        .eq("division_name", "Direksi")
        .eq("is_active", true)
        .maybeSingle();

      if (error || !directorDivision) {
        return {
          success: false,
          message: "Divisi Direksi tidak ditemukan atau tidak aktif.",
        };
      }

      divisionId = directorDivision.id;
    }

    if (role === "manager" || role === "staff") {
      if (!selectedDivisionId) {
        return {
          success: false,
          message: "Unit kerja wajib dipilih.",
        };
      }

      const { data: division, error } = await admin
        .from("divisions")
        .select("id, division_name")
        .eq("id", selectedDivisionId)
        .eq("is_active", true)
        .maybeSingle();

      if (error || !division) {
        return {
          success: false,
          message: "Unit kerja tidak ditemukan atau tidak aktif.",
        };
      }

      if (division.division_name === "Direksi") {
        return {
          success: false,
          message: "Manager dan Staff tidak dapat ditempatkan di Direksi.",
        };
      }

      divisionId = division.id;
    }

    // Super Admin tidak memiliki unit kerja.
    if (role === "super_admin") {
      divisionId = null;
    }

    // 4. Membuat password sementara secara acak.
    const temporaryPassword = randomBytes(18).toString("base64url");

    // 5. Membuat akun Supabase Authentication.
    const { data: authData, error: authError } =
      await admin.auth.admin.createUser({
        email,
        password: temporaryPassword,
        email_confirm: true,
      });

    if (authError || !authData.user) {
      return {
        success: false,
        message: authError?.message ?? "Gagal membuat akun pegawai.",
      };
    }

    // 6. Menyimpan profil pegawai.
    const { error: insertError } = await admin
      .from("profiles")
      .insert({
        id: authData.user.id,
        full_name: fullName,
        role,
        is_active: true,
        must_change_password: true,
        created_by_user_id: user.id,
        division_id: divisionId,
        employee_number: employeeNumber || null,
        position: position || null,
        address: address || null,
      });

    // Jika profil gagal dibuat, hapus akun Auth agar tidak yatim.
    if (insertError) {
      await admin.auth.admin.deleteUser(authData.user.id);

      return {
        success: false,
        message: `Gagal menyimpan profil pegawai: ${insertError.message}`,
      };
    }

    return {
      success: true,
      message: "Akun pegawai berhasil dibuat.",
      temporaryPassword,
    };
  } catch (error) {
    console.error("Create employee error:", error);

    return {
      success: false,
      message: "Terjadi kesalahan saat membuat akun pegawai.",
    };
  }
}

export type EmployeeActionResult = {
  success: boolean;
  message: string;
};

export async function toggleEmployeeStatusAction(
  employeeId: string,
  newStatus: boolean
): Promise<EmployeeActionResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, message: "Sesi login tidak ditemukan." };
    }

    const { data: currentProfile, error: profileError } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (
      profileError ||
      !currentProfile ||
      !currentProfile.is_active ||
      currentProfile.role !== "super_admin"
    ) {
      return {
        success: false,
        message: "Kamu tidak memiliki akses untuk mengubah status pegawai.",
      };
    }

    if (user.id === employeeId) {
      return {
        success: false,
        message: "Tidak dapat mengubah status akun sendiri.",
      };
    }

    const admin = createAdminClient();

    const { error: updateError } = await admin
      .from("profiles")
      .update({ is_active: newStatus })
      .eq("id", employeeId);

    if (updateError) {
      return {
        success: false,
        message: `Gagal mengubah status pegawai: ${updateError.message}`,
      };
    }

    return {
      success: true,
      message: newStatus
        ? "Akun pegawai berhasil diaktifkan."
        : "Akun pegawai berhasil dinonaktifkan.",
    };
  } catch (error) {
    console.error("Toggle employee status error:", error);
    return {
      success: false,
      message: "Terjadi kesalahan saat memperbarui status pegawai.",
    };
  }
}

export async function updateEmployeeAction(
  employeeId: string,
  formData: FormData
): Promise<EmployeeActionResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, message: "Sesi login tidak ditemukan." };
    }

    const { data: currentProfile, error: profileError } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (
      profileError ||
      !currentProfile ||
      !currentProfile.is_active ||
      currentProfile.role !== "super_admin"
    ) {
      return {
        success: false,
        message: "Kamu tidak memiliki akses untuk mengedit data pegawai.",
      };
    }

    const fullName = String(formData.get("full_name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const role = String(formData.get("role") ?? "");
    const selectedDivisionId = String(
      formData.get("division_id") ?? ""
    ).trim();
    const employeeNumber = String(
      formData.get("employee_number") ?? ""
    ).trim();
    const position = String(formData.get("position") ?? "").trim();
    const address = String(formData.get("address") ?? "").trim();

    if (!fullName || !email || !role) {
      return {
        success: false,
        message: "Nama, email, dan peran wajib diisi.",
      };
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return {
        success: false,
        message: "Format email tidak valid.",
      };
    }

    if (!allowedRoles.includes(role as (typeof allowedRoles)[number])) {
      return {
        success: false,
        message: "Peran pegawai tidak valid.",
      };
    }

    const admin = createAdminClient();

    // Periksa dan perbarui email di Supabase Auth jika berubah
    const { data: targetAuthUser, error: targetAuthError } =
      await admin.auth.admin.getUserById(employeeId);

    if (targetAuthError || !targetAuthUser.user) {
      return {
        success: false,
        message: "Akun autentikasi pegawai tidak ditemukan.",
      };
    }

    const currentEmail = (targetAuthUser.user.email ?? "").toLowerCase();
    if (email !== currentEmail) {
      const { error: updateEmailError } =
        await admin.auth.admin.updateUserById(employeeId, {
          email,
          email_confirm: true,
        });

      if (updateEmailError) {
        return {
          success: false,
          message: `Gagal memperbarui email pegawai: ${updateEmailError.message}`,
        };
      }
    }

    let divisionId: string | null = null;

    if (role === "direktur") {
      const { data: directorDivision, error } = await admin
        .from("divisions")
        .select("id")
        .eq("division_name", "Direksi")
        .eq("is_active", true)
        .maybeSingle();

      if (error || !directorDivision) {
        return {
          success: false,
          message: "Divisi Direksi tidak ditemukan atau tidak aktif.",
        };
      }
      divisionId = directorDivision.id;
    }

    if (role === "manager" || role === "staff") {
      if (!selectedDivisionId) {
        return {
          success: false,
          message: "Unit kerja wajib dipilih.",
        };
      }

      const { data: division, error } = await admin
        .from("divisions")
        .select("id, division_name")
        .eq("id", selectedDivisionId)
        .eq("is_active", true)
        .maybeSingle();

      if (error || !division) {
        return {
          success: false,
          message: "Unit kerja tidak ditemukan atau tidak aktif.",
        };
      }

      if (division.division_name === "Direksi") {
        return {
          success: false,
          message: "Manager dan Staff tidak dapat ditempatkan di Direksi.",
        };
      }

      divisionId = division.id;
    }

    if (role === "super_admin") {
      divisionId = null;
    }

    const { error: updateError } = await admin
      .from("profiles")
      .update({
        full_name: fullName,
        role,
        division_id: divisionId,
        employee_number: employeeNumber || null,
        position: position || null,
        address: address || null,
      })
      .eq("id", employeeId);

    if (updateError) {
      return {
        success: false,
        message: `Gagal memperbarui profil pegawai: ${updateError.message}`,
      };
    }

    return {
      success: true,
      message: "Data pegawai berhasil diperbarui.",
    };
  } catch (error) {
    console.error("Update employee error:", error);
    return {
      success: false,
      message: "Terjadi kesalahan saat memperbarui pegawai.",
    };
  }
}

export async function resetEmployeePasswordAction(
  employeeId: string,
  newPassword: string,
  requireChangeOnLogin: boolean
): Promise<EmployeeActionResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, message: "Sesi login tidak ditemukan." };
    }

    const { data: currentProfile, error: profileError } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (
      profileError ||
      !currentProfile ||
      !currentProfile.is_active ||
      currentProfile.role !== "super_admin"
    ) {
      return {
        success: false,
        message:
          "Kamu tidak memiliki akses untuk mengganti password pegawai.",
      };
    }

    if (!newPassword || newPassword.length < 8) {
      return {
        success: false,
        message: "Password baru minimal 8 karakter.",
      };
    }

    if (newPassword.length > 128) {
      return {
        success: false,
        message: "Password maksimal 128 karakter.",
      };
    }

    const admin = createAdminClient();

    const { error: authUpdateError } =
      await admin.auth.admin.updateUserById(employeeId, {
        password: newPassword,
      });

    if (authUpdateError) {
      return {
        success: false,
        message: `Gagal memperbarui password: ${authUpdateError.message}`,
      };
    }

    const { error: profileUpdateError } = await admin
      .from("profiles")
      .update({ must_change_password: requireChangeOnLogin })
      .eq("id", employeeId);

    if (profileUpdateError) {
      return {
        success: false,
        message: `Password sudah diubah, namun gagal memperbarui status wajib ganti password: ${profileUpdateError.message}`,
      };
    }

    return {
      success: true,
      message: "Password pegawai berhasil diperbarui.",
    };
  } catch (error) {
    console.error("Reset employee password error:", error);
    return {
      success: false,
      message: "Terjadi kesalahan saat memperbarui password pegawai.",
    };
  }
}

