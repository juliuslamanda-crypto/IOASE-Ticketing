import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import EditEmployeeForm from "./edit-employee-form";
import ResetEmployeePasswordCard from "./reset-password-card";

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">Memuat data pegawai...</p>
    </div>
  );
}

export default function EditEmployeePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <EditEmployeeContent params={params} />
    </Suspense>
  );
}

async function EditEmployeeContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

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
    redirect("/dashboard");
  }

  const admin = createAdminClient();

  const [
    { data: targetProfile, error: targetError },
    { data: authUser, error: authError },
    { data: divisions, error: divisionsError },
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, role, is_active, division_id, employee_number, position, address")
      .eq("id", id)
      .maybeSingle(),

    admin.auth.admin.getUserById(id),

    admin
      .from("divisions")
      .select("id, division_name")
      .order("division_name", { ascending: true }),
  ]);

  if (divisionsError) {
    throw new Error(`Gagal mengambil data divisi: ${divisionsError.message}`);
  }

  if (targetError || !targetProfile) {
    notFound();
  }

  const email = (!authError && authUser?.user?.email) ? authUser.user.email : "-";

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white px-6 py-5 lg:px-9">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/employees"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-slate-800">
              Edit Pegawai
            </h1>
            <p className="text-xs text-slate-500">
              Perbarui data pegawai {targetProfile.full_name}
            </p>
          </div>
        </div>
      </header>

      <section className="p-6 lg:p-9">
        <EditEmployeeForm
          employee={{
            id: targetProfile.id,
            fullName: targetProfile.full_name,
            email,
            role: targetProfile.role,
            divisionId: targetProfile.division_id,
            employeeNumber: targetProfile.employee_number,
            position: targetProfile.position,
            address: targetProfile.address,
            isActive: targetProfile.is_active,
          }}
          divisions={divisions ?? []}
        />

        <ResetEmployeePasswordCard
          employeeId={targetProfile.id}
          employeeName={targetProfile.full_name}
        />
      </section>
    </div>
  );
}
