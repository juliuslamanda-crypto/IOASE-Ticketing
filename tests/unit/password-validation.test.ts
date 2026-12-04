import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validatePasswordStrength } from "../../lib/password-validation.ts";

describe("validatePasswordStrength", () => {
  it("menolak password kurang dari 8 karakter", () => {
    const result = validatePasswordStrength("Ab1!xyz");
    assert.equal(result, "Password baru minimal 8 karakter.");
  });

  it("menolak password tanpa huruf kapital", () => {
    const result = validatePasswordStrength("oase2026!");
    assert.equal(
      result,
      "Password baru wajib mengandung minimal 1 huruf kapital (A-Z)."
    );
  });

  it("menolak password tanpa angka", () => {
    const result = validatePasswordStrength("OaseTiket!");
    assert.equal(
      result,
      "Password baru wajib mengandung minimal 1 angka (0-9)."
    );
  });

  it("menolak password tanpa simbol", () => {
    const result = validatePasswordStrength("Oase2026");
    assert.equal(
      result,
      "Password baru wajib mengandung minimal 1 simbol (contoh: !@#$%)."
    );
  });

  it("menerima password yang memenuhi semua kriteria", () => {
    assert.equal(validatePasswordStrength("Oase#2026"), null);
    assert.equal(validatePasswordStrength("Ticketing@99"), null);
  });
});
