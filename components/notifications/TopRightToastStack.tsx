"use client";

import React from "react";
import {
  MessageSquare,
  UserPlus,
  X,
  ArrowRight,
  XCircle,
  CheckCircle2,
  Sparkles,
  ArrowRightLeft,
} from "lucide-react";

export type PopupNotificationType =
  | "message"
  | "new_applicant"
  | "status_rejected"
  | "status_hired"
  | "stage_updated"
  | "move_proposal";

export interface PopupNotification {
  id: string;
  type: PopupNotificationType;
  title: string;
  subtitle: string;
  description: string;
  timeLabel: string;
  applicationId: string;
  jobId?: string;
  candidateProfileId?: string;
}

interface TopRightToastStackProps {
  notifications: PopupNotification[];
  onDismiss: (id: string) => void;
  onClickNotification: (notif: PopupNotification) => void;
}

function getToastTheme(type: PopupNotificationType) {
  switch (type) {
    case "new_applicant":
      return {
        border: "border-l-emerald-600",
        iconBg: "bg-emerald-100 text-emerald-700",
        badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
        cta: "text-emerald-700 group-hover:text-emerald-800",
        badgeLabel: "Pelamar Baru",
        ctaLabel: "Lihat & Review Profil",
        Icon: UserPlus,
      };
    case "status_rejected":
      return {
        border: "border-l-red-600",
        iconBg: "bg-red-100 text-red-700",
        badge: "bg-red-50 text-red-700 border-red-200",
        cta: "text-red-700 group-hover:text-red-800",
        badgeLabel: "Lamaran Ditolak",
        ctaLabel: "Lihat Riwayat Lamaran",
        Icon: XCircle,
      };
    case "status_hired":
      return {
        border: "border-l-emerald-600",
        iconBg: "bg-emerald-100 text-emerald-700",
        badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
        cta: "text-emerald-700 group-hover:text-emerald-800",
        badgeLabel: "Selamat! Diterima",
        ctaLabel: "Lihat Detail Lamaran",
        Icon: CheckCircle2,
      };
    case "stage_updated":
      return {
        border: "border-l-blue-600",
        iconBg: "bg-blue-100 text-blue-700",
        badge: "bg-blue-50 text-blue-700 border-blue-200",
        cta: "text-blue-700 group-hover:text-blue-800",
        badgeLabel: "Tahap Diperbarui",
        ctaLabel: "Lihat Progres Seleksi",
        Icon: Sparkles,
      };
    case "move_proposal":
      return {
        border: "border-l-indigo-600",
        iconBg: "bg-indigo-100 text-indigo-700",
        badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
        cta: "text-indigo-700 group-hover:text-indigo-800",
        badgeLabel: "Tawaran Pindah Posisi",
        ctaLabel: "Konfirmasi Sekarang",
        Icon: ArrowRightLeft,
      };
    case "message":
    default:
      return {
        border: "border-l-primary",
        iconBg: "bg-primary/10 text-primary",
        badge: "bg-primary/10 text-primary border-primary/20",
        cta: "text-primary group-hover:text-primary-container",
        badgeLabel: "Pesan Masuk",
        ctaLabel: "Buka & Balas Chat",
        Icon: MessageSquare,
      };
  }
}

export default function TopRightToastStack({
  notifications,
  onDismiss,
  onClickNotification,
}: TopRightToastStackProps) {
  if (notifications.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed top-4 right-4 z-[80] flex flex-col gap-2.5 w-[350px] sm:w-[390px] max-w-[calc(100vw-2rem)] pointer-events-none"
    >
      {notifications.map((notif) => {
        const theme = getToastTheme(notif.type);
        const IconComponent = theme.Icon;

        return (
          <div
            key={notif.id}
            role="status"
            onClick={() => onClickNotification(notif)}
            className={`pointer-events-auto group relative bg-white rounded-xl shadow-xl border border-table-border border-l-4 ${theme.border} p-3.5 cursor-pointer hover:shadow-2xl transition-all duration-200 animate-in fade-in slide-in-from-right-4`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${theme.iconBg}`}
              >
                <IconComponent className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-0 pr-5">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider leading-none border ${theme.badge}`}
                  >
                    {theme.badgeLabel}
                  </span>
                  {notif.timeLabel && (
                    <span className="text-[10px] text-slate-400 font-mono">
                      {notif.timeLabel}
                    </span>
                  )}
                </div>

                <p className="text-xs font-bold text-slate-900 truncate mt-1.5">
                  {notif.title}
                </p>
                <p className="text-[11px] font-semibold text-primary/80 truncate">
                  {notif.subtitle}
                </p>
                <p className="text-[11px] text-slate-600 line-clamp-2 mt-1 leading-snug">
                  {notif.description}
                </p>

                <div
                  className={`mt-2 inline-flex items-center gap-1 text-[11px] font-bold ${theme.cta}`}
                >
                  <span>{theme.ctaLabel}</span>
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss(notif.id);
                }}
                aria-label="Tutup notifikasi"
                title="Tutup"
                className="absolute top-2.5 right-2.5 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
