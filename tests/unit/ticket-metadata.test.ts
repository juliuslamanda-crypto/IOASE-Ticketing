import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseTicketPriority } from "../../lib/ticket-priority.ts";
import {
  formatFileSize,
  formatProgressNoteWithAttachments,
  formatTicketDescriptionWithMetadata,
  parseTicketAttachments,
} from "../../lib/ticket-attachments.ts";
import { isValidWidgetStatusSlug } from "../../lib/ticket-status-pages.ts";

describe("parseTicketPriority", () => {
  it("mengambil prioritas dari tag deskripsi dan membersihkan tag", () => {
    const result = parseTicketPriority(
      undefined,
      "[URGENT]\nServer produksi tidak bisa diakses."
    );
    assert.equal(result.priority, "urgent");
    assert.equal(
      result.cleanDescription,
      "Server produksi tidak bisa diakses."
    );
  });

  it("mengutamakan kolom priority jika tersedia", () => {
    const result = parseTicketPriority("high", "Kendala printer");
    assert.equal(result.priority, "high");
    assert.equal(result.cleanDescription, "Kendala printer");
  });

  it("menggunakan default medium jika tidak ada tag atau kolom", () => {
    const result = parseTicketPriority(null, "Permintaan akses akun");
    assert.equal(result.priority, "medium");
  });
});

describe("ticket attachments metadata", () => {
  it("melakukan round-trip format dan parse lampiran tiket", () => {
    const sampleFiles = [
      {
        name: "error-log.txt",
        url: "https://example.com/error-log.txt",
        size: 2048,
        type: "text/plain",
      },
    ];

    const formatted = formatTicketDescriptionWithMetadata(
      "high",
      "Aplikasi error saat login.",
      sampleFiles
    );

    const parsed = parseTicketAttachments(formatted);
    assert.equal(parsed.attachments.length, 1);
    assert.equal(parsed.attachments[0].name, "error-log.txt");
    assert.equal(parsed.cleanDescription, "Aplikasi error saat login.");
  });

  it("melakukan format dan parse lampiran catatan progres", () => {
    const note = formatProgressNoteWithAttachments("Sudah diperbaiki.", [
      {
        name: "bukti.png",
        url: "https://example.com/bukti.png",
        size: 102400,
        type: "image/png",
      },
    ]);

    const parsed = parseTicketAttachments(note);
    assert.equal(parsed.cleanDescription, "Sudah diperbaiki.");
    assert.equal(parsed.attachments.length, 1);
    assert.equal(parsed.attachments[0].name, "bukti.png");
  });

  it("memformat ukuran file dengan benar", () => {
    assert.equal(formatFileSize(0), "0 B");
    assert.equal(formatFileSize(1024), "1 KB");
    assert.equal(formatFileSize(1048576), "1 MB");
  });
});

describe("isValidWidgetStatusSlug", () => {
  it("menerima slug status yang valid dan menolak yang tidak valid", () => {
    assert.equal(isValidWidgetStatusSlug("all"), true);
    assert.equal(isValidWidgetStatusSlug("in_progress"), true);
    assert.equal(isValidWidgetStatusSlug("resolved"), true);
    assert.equal(isValidWidgetStatusSlug("closed"), false);
    assert.equal(isValidWidgetStatusSlug("unknown_status"), false);
  });
});
