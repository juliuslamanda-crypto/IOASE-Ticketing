import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import ProfileForm from "./profile-form";

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  direktur: "Direktur",
  manager: "Manager",
  staff: "Staff",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">Memuat profil pengguna...</p>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<Loading />}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(
      "full_name, role, is_active, division_id, employee_number, position, address, created_at"
    )
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active) {
    redirect("/");
  }

  const { data: division } = profile.division_id
    ? await supabase
        .from("divisions")
        .select("division_name")
        .eq("id", profile.division_id)
        .maybeSingle()
    : { data: null };

  const avatarUrl =
    typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : null;

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white px-6 py-5 lg:px-9">
        <h1 className="text-lg font-bold text-slate-800">Profil Saya</h1>
        <p className="mt-1 text-xs text-slate-500">
          Kelola foto profil, informasi pribadi, dan keamanan akun Anda.
        </p>
      </header>

      <section className="space-y-6 p-6 lg:p-9">
        <ProfileForm
          profile={{
            fullName: profile.full_name,
            email: user.email ?? "-",
            roleLabel: roleLabels[profile.role] ?? profile.role,
            divisionName: division?.division_name ?? null,
            employeeNumber: profile.employee_number,
            position: profile.position,
            address: profile.address,
            isActive: profile.is_active,
            createdAt: formatDate(profile.created_at),
            avatarUrl,
          }}
        />

        <footer className="pb-4 text-center text-xs text-slate-400">
          © 2026 PT Informatics OASE · Ticketing System
        </footer>
      </section>
    </div>
  );
}
