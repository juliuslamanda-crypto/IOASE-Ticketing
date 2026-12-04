import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { parseTicketAttachments } from "../../lib/ticket-attachments.ts";
import { parseTicketPriority } from "../../lib/ticket-priority.ts";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

assert.ok(supabaseUrl, "NEXT_PUBLIC_SUPABASE_URL harus tersedia di .env.local");
assert.ok(supabaseSecretKey, "SUPABASE_SECRET_KEY harus tersedia di .env.local");

const admin = createClient(supabaseUrl, supabaseSecretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

describe("Integrasi Supabase Ticketing-OASE", () => {
  it("memastikan data master divisi utama aktif", async () => {
    const { data: divisions, error } = await admin
      .from("divisions")
      .select("division_name, is_active")
      .eq("is_active", true);

    assert.equal(error, null);
    assert.ok(divisions && divisions.length > 0);

    const names = divisions.map((d) => d.division_name);
    assert.ok(
      names.includes("Teknik Pemeliharaan Sistem Aplikasi & Jaringan"),
      "Divisi Teknik harus aktif"
    );
    assert.ok(names.includes("Direksi"), "Divisi Direksi harus aktif");
  });

  it("memastikan bucket storage ticket-attachments tersedia dan publik", async () => {
    const { data: buckets, error } = await admin.storage.listBuckets();
    assert.equal(error, null);

    const bucket = buckets?.find((b) => b.name === "ticket-attachments");
    assert.ok(bucket, "Bucket ticket-attachments harus ada");
    assert.equal(bucket.public, true);
  });

  it("memastikan query tabel tickets dan profiles berjalan serta metadata dapat diparsing", async () => {
    const { data: tickets, error: ticketErr } = await admin
      .from("tickets")
      .select(
        "id, ticket_number, subject, description, status, created_by_user_id, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(5);

    assert.equal(ticketErr, null);
    assert.ok(Array.isArray(tickets));

    for (const ticket of tickets) {
      const { cleanDescription } = parseTicketAttachments(ticket.description);
      const { priority } = parseTicketPriority(undefined, cleanDescription);
      assert.ok(["low", "medium", "high", "urgent"].includes(priority));
    }
  });
});
