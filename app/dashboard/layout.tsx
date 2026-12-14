
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "./dashboard-sidebar";

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">
        Memeriksa akses pengguna...
      </p>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <DashboardAccessGuard>
        {children}
      </DashboardAccessGuard>
    </Suspense>
  );
}

async function DashboardAccessGuard({
  children,
}: {
  children: ReactNode;
}) {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, role, is_active, division_id, must_change_password")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile || !profile.is_active) {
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
    <div className="flex min-h-screen flex-col bg-slate-100 lg:flex-row">
      <DashboardSidebar
        role={profile.role}
        divisionName={division?.division_name ?? null}
        fullName={profile.full_name}
        avatarUrl={avatarUrl}
      />

      <main className="min-w-0 flex-1">
        {children}
      </main>
    </div>
  );
}
