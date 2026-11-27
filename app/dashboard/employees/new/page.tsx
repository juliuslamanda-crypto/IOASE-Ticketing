
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import CreateEmployeeForm from "./create-employee-form";

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">Memuat formulir pegawai...</p>
    </div>
  );
}

export default function NewEmployeePage() {
  return (
    <Suspense fallback={<Loading />}>
      <NewEmployeeContent />
    </Suspense>
  );
}

async function NewEmployeeContent() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active || profile.role !== "super_admin") {
    redirect("/dashboard");
  }

  const admin = createAdminClient();

  const { data: divisions, error } = await admin
    .from("divisions")
    .select("id, division_name")
    .eq("is_active", true)
    .order("division_name");

  if (error) {
    throw new Error(`Gagal mengambil data unit kerja: ${error.message}`);
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <main>
        <header className="border-b border-slate-200 bg-white px-6 py-5 lg:px-9">
          <h1 className="text-lg font-bold text-slate-800">
            Manajemen Pegawai
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Tambahkan akun pegawai baru.
          </p>
        </header>

        <section className="space-y-6 p-6 lg:p-9">
          <Link
            href="/dashboard/employees"
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-700"
          >
            <ArrowLeft size={17} />
            Kembali ke Daftar Pegawai
          </Link>

          <div>
            <h2 className="text-2xl font-bold text-slate-800">
              Tambah Pegawai
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Lengkapi informasi untuk membuat akun pegawai baru.
            </p>
          </div>

          <CreateEmployeeForm divisions={divisions ?? []} />
        </section>
      </main>
    </div>
  );
}
