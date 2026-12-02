export type WidgetStatusSlug =
  | "all"
  | "new"
  | "assigned"
  | "in_progress"
  | "resolved"
  | "closed";

export type WidgetStatusMeta = {
  slug: WidgetStatusSlug;
  widgetLabel: string;
  pageTitle: string;
  eyebrow: string;
  widgetDescription: string;
  pageDescription: string;
  iconKey: "clipboard" | "alert" | "ticket" | "clock" | "check" | "closed";
  iconClass: string;
  badgeClass: string;
};

export const WIDGET_STATUS_LIST: WidgetStatusMeta[] = [
  {
    slug: "all",
    widgetLabel: "Total Tiket",
    pageTitle: "Total Tiket",
    eyebrow: "Semua Status",
    widgetDescription: "Seluruh tiket yang dapat diakses",
    pageDescription:
      "Daftar seluruh tiket dari semua status yang dapat Anda akses.",
    iconKey: "clipboard",
    iconClass: "bg-blue-50 text-blue-600",
    badgeClass: "bg-blue-50 text-blue-700 ring-blue-200",
  },
  {
    slug: "new",
    widgetLabel: "Tiket Baru",
    pageTitle: "Tiket Baru",
    eyebrow: "Antrean Masuk",
    widgetDescription: "Menunggu diambil",
    pageDescription:
      "Daftar tiket baru yang sedang mengantre menunggu diambil petugas teknik.",
    iconKey: "alert",
    iconClass: "bg-sky-50 text-sky-600",
    badgeClass: "bg-sky-50 text-sky-700 ring-sky-200",
  },
  {
    slug: "assigned",
    widgetLabel: "Ditugaskan",
    pageTitle: "Tiket Ditugaskan",
    eyebrow: "Penugasan Aktif",
    widgetDescription: "Sudah diambil petugas",
    pageDescription:
      "Daftar tiket yang sudah diambil atau ditugaskan kepada petugas teknik.",
    iconKey: "ticket",
    iconClass: "bg-purple-50 text-purple-600",
    badgeClass: "bg-purple-50 text-purple-700 ring-purple-200",
  },
  {
    slug: "in_progress",
    widgetLabel: "Dalam Proses",
    pageTitle: "Tiket Dalam Proses",
    eyebrow: "Sedang Dikerjakan",
    widgetDescription: "Sedang ditangani",
    pageDescription:
      "Daftar tiket yang saat ini sedang aktif ditangani oleh petugas teknik.",
    iconKey: "clock",
    iconClass: "bg-amber-50 text-amber-600",
    badgeClass: "bg-amber-50 text-amber-700 ring-amber-200",
  },
  {
    slug: "resolved",
    widgetLabel: "Selesai Ditangani",
    pageTitle: "Tiket Selesai Ditangani",
    eyebrow: "Penyelesaian Teknis",
    widgetDescription: "Menunggu penutupan",
    pageDescription:
      "Daftar tiket yang telah selesai ditangani dan menunggu penutupan.",
    iconKey: "check",
    iconClass: "bg-emerald-50 text-emerald-600",
    badgeClass: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  {
    slug: "closed",
    widgetLabel: "Ditutup",
    pageTitle: "Tiket Ditutup",
    eyebrow: "Arsip Selesai",
    widgetDescription: "Tiket telah ditutup",
    pageDescription:
      "Daftar tiket yang telah ditutup dan selesai diproses sepenuhnya.",
    iconKey: "closed",
    iconClass: "bg-slate-100 text-slate-600",
    badgeClass: "bg-slate-100 text-slate-700 ring-slate-200",
  },
];

export const WIDGET_STATUS_MAP: Record<WidgetStatusSlug, WidgetStatusMeta> =
  WIDGET_STATUS_LIST.reduce(
    (acc, item) => {
      acc[item.slug] = item;
      return acc;
    },
    {} as Record<WidgetStatusSlug, WidgetStatusMeta>
  );

export function isValidWidgetStatusSlug(
  value: string
): value is WidgetStatusSlug {
  return value in WIDGET_STATUS_MAP;
}
