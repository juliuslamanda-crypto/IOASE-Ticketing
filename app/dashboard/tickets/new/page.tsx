import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CreateTicketForm from "./create-ticket-form";

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">Memuat formulir tiket...</p>
    </div>
  );
}

export default function NewTicketPage() {
  return (
    <Suspense fallback={<Loading />}>
      <NewTicketContent />
    </Suspense>
  );
}

async function NewTicketContent() {
  await connection();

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

  if (profileError || !profile || !profile.is_active) {
    redirect("/");
  }

  if (!["manager", "staff"].includes(profile.role)) {
    redirect("/dashboard");
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 sm:px-6 lg:px-9">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <p className="text-sm font-semibold text-blue-600">
            TICKETING OASE
          </p>

          <h1 className="mt-2 text-2xl font-bold text-slate-800">
            Buat Tiket
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Isi perihal dan deskripsi tiket untuk menyampaikan
            permasalahan atau kebutuhan kepada tim terkait.
          </p>
        </div>

        <CreateTicketForm />
      </div>
    </main>
  );
}