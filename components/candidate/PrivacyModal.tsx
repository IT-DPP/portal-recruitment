"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, CheckCircle2, Lock, FileText, ArrowRight } from "lucide-react";
import { useSession } from "next-auth/react";

export default function PrivacyModal() {
  const { data: session, status } = useSession();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (status === "loading") return;

    try {
      // Triggered when candidate logs in or visits candidate dashboard without prior acknowledgement in this session
      const shouldShowExplicit = sessionStorage.getItem("showPrivacyModal") === "true";
      const userId = (session?.user as any)?.id;
      const sessionConsentKey = userId ? `dpp_privacy_acknowledged_${userId}` : "dpp_privacy_acknowledged_guest";
      const alreadyAcknowledged = sessionStorage.getItem(sessionConsentKey) === "true";

      if (shouldShowExplicit || (!alreadyAcknowledged && session?.user)) {
        setIsOpen(true);
        if (shouldShowExplicit) {
          sessionStorage.removeItem("showPrivacyModal");
        }
      }
    } catch {
      // Ignore storage access errors in restricted privacy/iframe contexts
    }
  }, [session, status]);

  const handleAcknowledge = () => {
    try {
      const userId = (session?.user as any)?.id;
      const sessionConsentKey = userId ? `dpp_privacy_acknowledged_${userId}` : "dpp_privacy_acknowledged_guest";
      sessionStorage.setItem(sessionConsentKey, "true");
    } catch {
      // Ignore storage access errors
    }
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-300"
    >
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-300">
        {/* Header Ribbon */}
        <div className="bg-linear-to-r from-[#0A2540] to-[#12365C] p-6 text-white relative shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 text-white shadow-sm">
              <ShieldCheck className="w-7 h-7 text-emerald-400" />
            </div>
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold tracking-wider uppercase mb-1">
                Kepatuhan UU PDP No. 27 / 2022
              </span>
              <h3 className="text-lg font-bold text-white tracking-tight leading-snug">
                Pemberitahuan Privasi &amp; Ketentuan Rekrutmen
              </h3>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4 overflow-y-auto">
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            Selamat datang di Portal Rekrutmen <strong>PT Dian Pandu Pratama</strong>. Untuk menjamin transparansi serta kenyamanan Anda selama proses seleksi, kami sampaikan ketentuan pemanfaatan data pribadi dan aturan lamaran Anda:
          </p>

          <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs text-slate-700">
            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 leading-relaxed">
                <strong className="text-slate-900">Eksklusif untuk Keperluan Rekrutmen:</strong> Seluruh data identitas (NIK, KK), riwayat pendidikan, dan berkas lamaran yang Anda unggah <strong>hanya digunakan semata-mata untuk verifikasi kualifikasi dan proses seleksi kerja</strong> di PT Dian Pandu Pratama beserta mitra operasional resmi.
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-md bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                <Lock className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 leading-relaxed">
                <strong className="text-slate-900">Keamanan & Enkripsi Data:</strong> Data pribadi yang tersimpan diproteksi dengan enkripsi bertingkat sesuai standar industri perbankan & tata kelola data rekrutmen.
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-md bg-slate-200 text-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                <FileText className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 leading-relaxed">
                <strong className="text-slate-900">Bebas Pungutan Biaya & Bebas Komersialisasi:</strong> Proses seleksi rekrutmen tidak dipungut biaya apapun (Gratis). Data Anda tidak akan dibagikan atau diperjualbelikan kepada pihak ketiga manapun.
              </div>
            </div>
          </div>

          {/* Company Recruitment Rule: 1 Job Opening per NIK */}
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-4 h-4" />
            </div>
            <div className="flex-1">
              <h4 className="font-bold text-amber-950 text-xs sm:text-sm leading-snug">
                Aturan Rekrutmen Perusahaan: Pembatasan 1 Lowongan per NIK
              </h4>
              <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                Berdasarkan regulasi rekrutmen perusahaan, setiap kandidat (berdasarkan <strong>NIK</strong>) hanya diperbolehkan memiliki <strong>1 proses lamaran aktif</strong>. Anda tidak dapat melamar ke lowongan lain selama proses lamaran masih berjalan, dan dapat melamar lowongan lain apabila proses seleksi berakhir (tidak lolos/ditolak) atau lowongan tersebut telah ditutup/kebutuhannya terpenuhi.
              </p>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 italic">
            Dengan melanjutkan akses ke akun kandidat Anda, Anda menyetujui pemrosesan data dan aturan rekrutmen di atas demi kelancaran proses seleksi.
          </p>

          <div className="pt-2">
            <button
              onClick={handleAcknowledge}
              className="w-full py-3 px-4 bg-primary hover:bg-primary-hover text-white text-sm font-bold rounded-xl transition-all shadow-md active:scale-[0.99] flex items-center justify-center gap-2"
            >
              <span>Saya Memahami &amp; Menyetujui</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
