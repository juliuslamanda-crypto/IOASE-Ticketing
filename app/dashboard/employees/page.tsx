
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Users, UserPlus } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import EmployeeTable from "./employee-table";

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">Memuat data pegawai...</p>
    </div>
  );
}

export default function EmployeesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <EmployeesContent />
    </Suspense>
  );
}

async function EmployeesContent() {
  await connection();

  // Memastikan pengguna sudah login dan merupakan Super Admin.
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    profile.role !== "super_admin"
  ) {
    redirect("/dashboard");
  }

  // Mengambil data menggunakan Admin Client di server.
  const admin = createAdminClient();

  const [
    { data: profiles, error: profilesError },
    { data: divisions, error: divisionsError },
    { data: authData, error: authError },
  ] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "id, full_name, role, is_active, must_change_password, division_id, employee_number, position, address"
      )
      .order("created_at", { ascending: false }),

    admin
      .from("divisions")
      .select("id, division_name"),

    admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    }),
  ]);

  if (profilesError) {
    throw new Error(`Gagal mengambil data pegawai: ${profilesError.message}`);
  }

  if (divisionsError) {
    throw new Error(`Gagal mengambil data divisi: ${divisionsError.message}`);
  }

  if (authError) {
    throw new Error(`Gagal mengambil email pegawai: ${authError.message}`);
  }

  const employeeRows = profiles ?? [];
  const divisionRows = divisions ?? [];
  const authUsers = authData.users ?? [];

  const emailMap = new Map(
    authUsers.map((item) => [item.id, item.email ?? "-"])
  );

  const divisionMap = new Map(
    divisionRows.map((item) => [item.id, item.division_name])
  );

  return (
    <div className="min-h-screen bg-slate-100">
      <main className="min-w-0 flex-1">
        <header className="border-b border-slate-200 bg-white px-6 py-5 lg:px-9">
          <h1 className="text-lg font-bold text-slate-800">
            Manajemen Pegawai
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Kelola akun dan data pegawai PT Informatics OASE.
          </p>
        </header>

        <section className="space-y-6 p-6 lg:p-9">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-blue-600">
                Pengelolaan Akun
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-800">
                Daftar Pegawai
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Terdapat {employeeRows.length} akun pegawai.
              </p>
            </div>

           <div className="flex flex-wrap items-center gap-3">
  <div className="flex items-center gap-3 rounded-lg bg-blue-50 px-4 py-3 text-sm font-medium text-blue-700">
    <Users size={18} />
    {employeeRows.length} Pegawai
  </div>

  <Link
    href="/dashboard/employees/new"
    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
  >
    <UserPlus size={18} />
    Tambah Pegawai
  </Link>
</div>
          </div>

          {employeeRows.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
              <Users size={32} className="mx-auto text-slate-400" />
              <p className="mt-3 font-semibold text-slate-700">
                Belum ada data pegawai
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Data pegawai akan muncul di halaman ini.
              </p>
            </div>
          ) : (
            <EmployeeTable
              currentUserId={user.id}
              employees={employeeRows.map((employee) => ({
                id: employee.id,
                fullName: employee.full_name,
                email: emailMap.get(employee.id) ?? "-",
                role: employee.role,
                divisionName: employee.division_id
                  ? divisionMap.get(employee.division_id) ?? "-"
                  : "-",
                employeeNumber: employee.employee_number || "-",
                position: employee.position || "-",
                isActive: employee.is_active,
                mustChangePassword: employee.must_change_password,
              }))}
            />
          )}

          <footer className="pb-4 text-center text-xs text-slate-400">
            © 2026 PT Informatics OASE · Ticketing System
          </footer>
        </section>
      </main>
    </div>
  );
}
