export const dynamic = "force-dynamic";

import React from "react";
import { getPublicJobById } from "@/app/actions/job";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  MapPin,
  Building2,
  Calendar,
  CheckCircle2,
  Briefcase,
  ShieldCheck,
  Award,
  Users,
  LogIn,
  HardHat,
  GraduationCap,
} from "lucide-react";
import { notFound, redirect } from "next/navigation";
import LandingFooter from "@/components/landing/LandingFooter";
import { formatAllowedEducations } from "@/lib/education-qualification";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await getPublicJobById(slug);
  if (!res.success || !res.data) return { title: "Lowongan Tidak Ditemukan" };

  const title = res.data.positionName || res.data.position?.name || "Lowongan Pekerjaan";
  return {
    title: `${title} | PT Dian Pandu Pratama (DPP)`,
  };
}

export default async function PublicJobDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await getPublicJobById(slug);

  if (!res.success || !res.data) {
    notFound();
  }

  const job = res.data;

  // Backward compatibility: if accessed via legacy CUID ID, redirect permanently to clean SEO slug
  if (job.slug && slug !== job.slug && slug === job.id) {
    redirect(`/jobs/${job.slug}`);
  }

  const title = job.positionName || job.position?.name || "Lowongan Pekerjaan";

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans text-slate-800">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center shrink-0"
            aria-label="Beranda PT Dian Pandu Pratama"
          >
            <Image
              src="/images/branding/dpp-logo-new.png"
              alt="Logo PT Dian Pandu Pratama"
              width={200}
              height={86}
              className="h-10 sm:h-11 w-auto object-contain"
              priority
            />
          </Link>

          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-300 rounded-xl transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Semua Lowongan
          </Link>
        </div>
      </header>

      {/* Main Body */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
          {/* Header */}
          <div className="p-8 sm:p-10 border-b border-slate-200 bg-linear-to-r from-slate-50 via-white to-slate-50">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-block px-3 py-1 bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider rounded-full">
                {job.department?.name || job.departmentName || "Operasional"}
              </span>
              <span className="inline-block px-3 py-1 bg-zinc-100 text-zinc-800 border border-zinc-200 text-xs font-bold uppercase tracking-wider rounded-full">
                {job.statusPermintaan || "Labor Supply"}
              </span>
              {Array.isArray(job.allowedEducations) && job.allowedEducations.length > 0 && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-bold rounded-full">
                  <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
                  Pendidikan: {formatAllowedEducations(job.allowedEducations)}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A2540] mb-4">{title}</h1>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-medium text-slate-600 pt-2 border-t border-slate-200">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#D9232A] shrink-0" />
                <span>
                  {job.city?.name || "Semua Kota"}, {job.province?.name || "Indonesia"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-primary shrink-0" />
                <span>Klien: {job.customer?.name || "Mitra Industri DPP"}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Tayang: {new Date(job.publishedDate || job.createdAt).toLocaleDateString("id-ID")}</span>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="p-8 sm:p-10 space-y-8">
            {job.deskripsi && (
              <section className="space-y-3">
                <h2 className="text-base font-bold text-[#0A2540] flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Briefcase className="w-5 h-5 text-[#C81E25]" /> Deskripsi Pekerjaan
                </h2>
                <div className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {job.deskripsi}
                </div>
              </section>
            )}

            {job.kualifikasi && (
              <section className="space-y-3">
                <h2 className="text-base font-bold text-[#0A2540] flex items-center gap-2 border-b border-slate-100 pb-2">
                  <CheckCircle2 className="w-5 h-5 text-[#C81E25]" /> Kualifikasi & Persyaratan
                </h2>
                <div className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {job.kualifikasi}
                </div>
              </section>
            )}

            {job.benefit && (
              <section className="space-y-3">
                <h2 className="text-base font-bold text-[#0A2540] flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Award className="w-5 h-5 text-amber-600" /> Fasilitas & Benefit
                </h2>
                <div className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {job.benefit}
                </div>
              </section>
            )}

            {/* Standard DPP Compliance Notice */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs text-slate-600">
              <p className="font-bold text-slate-800 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#C81E25]" /> Kebijakan Rekrutmen PT Dian Pandu Pratama:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-[11px] text-slate-600">
                <li>Proses rekrutmen PT DPP tidak dipungut biaya apapun (Gratis).</li>
                <li>Tahapan seleksi terstandarisasi mencakup CV Screening, Wawancara, Asesmen Keterampilan, dan MCU Fit-to-Work.</li>
                <li>Seluruh data pelamar dilindungi dan dienkripsi AES-256-GCM sesuai Undang-Undang Pelindungan Data Pribadi (UU PDP No. 27 Tahun 2022).</li>
              </ul>
            </div>
          </div>

          {/* Footer Action */}
          <div className="p-8 border-t border-slate-200 bg-slate-50/70 text-center space-y-3">
            <h3 className="text-base font-bold text-slate-900">Tertarik bergabung dengan posisi ini?</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Silakan masuk ke Portal Kandidat atau buat profil karir baru untuk mengirimkan lamaran Anda secara resmi.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/login"
                className="px-6 py-2.5 bg-[#C81E25] hover:bg-[#A8181E] text-white font-bold rounded-xl text-xs transition-all shadow-xs flex items-center gap-2"
              >
                <LogIn className="w-4 h-4 text-white" />
                Masuk &amp; Lamar Sekarang
              </Link>
              <Link
                href="/candidate/register"
                className="px-6 py-2.5 bg-white border border-zinc-900 hover:bg-zinc-900 hover:text-white text-zinc-900 font-bold rounded-xl text-xs transition-all shadow-2xs"
              >
                Daftar Akun Baru
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* Footer — Corporate Bright Theme */}
      <div className="mt-16">
        <LandingFooter />
      </div>
    </div>
  );
}
