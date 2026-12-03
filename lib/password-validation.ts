export const PASSWORD_REQUIREMENTS_TEXT =
  "Minimal 8 karakter, wajib mengandung huruf kapital, angka, dan simbol.";

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return "Password baru minimal 8 karakter.";
  }

  if (password.length > 128) {
    return "Password baru maksimal 128 karakter.";
  }

  if (!/[A-Z]/.test(password)) {
    return "Password baru wajib mengandung minimal 1 huruf kapital (A-Z).";
  }

  if (!/[0-9]/.test(password)) {
    return "Password baru wajib mengandung minimal 1 angka (0-9).";
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Password baru wajib mengandung minimal 1 simbol (contoh: !@#$%).";
  }

  return null;
}
