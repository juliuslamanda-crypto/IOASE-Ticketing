"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Menonaktifkan flag must_change_password setelah pengguna berhasil
 * mengatur ulang password melalui tautan pemulihan email.
 */
export async function clearMustChangePasswordAfterResetAction(): Promise<void> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return;
    }

    const admin = createAdminClient();
    const { error: updateError } = await admin
      .from("profiles")
      .update({ must_change_password: false })
      .eq("id", user.id)
      .eq("must_change_password", true);

    if (updateError) {
      console.error(
        "Gagal menonaktifkan must_change_password setelah reset:",
        updateError
      );
    }
  } catch (error) {
    console.error("clearMustChangePasswordAfterResetAction error:", error);
  }
}
