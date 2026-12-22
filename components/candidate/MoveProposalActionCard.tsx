"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  AlertCircle,
  XCircle,
  Loader2,
  ArrowRightLeft,
  Building2,
  MapPin,
} from "lucide-react";
import { respondToJobMoveProposal } from "@/app/actions/candidate-application";

export interface MoveProposalData {
  status: "PENDING" | "ACCEPTED" | "DECLINED" | string;
  proposedAt?: string;
  targetJobId?: string;
  targetJobTitle?: string;
  targetJobRegistrationNo?: string;
  targetCustomerName?: string;
  targetSiteName?: string;
  note?: string;
  candidateDeclineReason?: string;
}

interface MoveProposalActionCardProps {
  applicationId: string;
  moveProposalData?: MoveProposalData | null;
  onRefresh?: () => void;
}

export default function MoveProposalActionCard({
  applicationId,
  moveProposalData,
  onRefresh,
}: MoveProposalActionCardProps) {
  const [isAcceptMoveModalOpen, setIsAcceptMoveModalOpen] = useState(false);
  const [isDeclineMoveModalOpen, setIsDeclineMoveModalOpen] = useState(false);
  const [moveDeclineReason, setMoveDeclineReason] = useState("");
  const [isSubmittingMove, setIsSubmittingMove] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (!moveProposalData || !moveProposalData.status) return null;

  const handleAcceptMove = async () => {
    setIsSubmittingMove(true);
    setErrorMessage("");
    try {
      const res = await respondToJobMoveProposal(applicationId, "ACCEPT");
      if (res.success) {
        setIsAcceptMoveModalOpen(false);
        window.alert(
          res.message ||
            "Tawaran pemindahan lowongan berhasil disetujui! Anda sekarang terdaftar pada lowongan baru."
        );
        if (onRefresh) onRefresh();
        else window.location.reload();
      } else {
        setErrorMessage(res.error || "Gagal menyetujui pemindahan lowongan.");
      }
    } catch (err: unknown) {
      console.error(err);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memproses persetujuan."
      );
    } finally {
      setIsSubmittingMove(false);
    }
  };

  const handleDeclineMove = async () => {
    setIsSubmittingMove(true);
    setErrorMessage("");
    try {
      const res = await respondToJobMoveProposal(applicationId, "DECLINE", {
        reason: moveDeclineReason.trim() || undefined,
      });
      if (res.success) {
        setIsDeclineMoveModalOpen(false);
        setMoveDeclineReason("");
        window.alert(
          res.message ||
            "Penolakan tawaran pemindahan lowongan telah disampaikan ke tim rekrutmen."
        );
        if (onRefresh) onRefresh();
        else window.location.reload();
      } else {
        setErrorMessage(res.error || "Gagal menolak pemindahan lowongan.");
      }
    } catch (err: unknown) {
      console.error(err);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memproses penolakan."
      );
    } finally {
      setIsSubmittingMove(false);
    }
  };

  return (
    <>
      {moveProposalData.status === "PENDING" && (
        <div className="bg-gradient-to-br from-indigo-50/90 via-white to-blue-50/90 border-2 border-indigo-400 rounded-2xl p-5 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h5 className="font-bold text-sm text-indigo-950 flex items-center gap-2">
                  Tawaran Pengalihan ke Lowongan Lain dari Tim Rekrutmen
                  <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded-full animate-pulse">
                    Butuh Konfirmasi Anda
                  </span>
                </h5>
                {moveProposalData.proposedAt && (
                  <span className="text-[11px] text-indigo-600 font-mono">
                    {new Date(moveProposalData.proposedAt).toLocaleString("id-ID")}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-700 mt-1.5 leading-relaxed">
                Tim rekrutmen kami menawarkan pengalihan proses lamaran Anda ke posisi pekerjaan alternatif berikut. Silakan tinjau detailnya dan pilih untuk menyetujui atau menolak tawaran ini:
              </p>

              {/* Target Job Opening Card */}
              <div className="mt-3 bg-white p-4 rounded-xl border border-indigo-200 shadow-xs space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-gray-100">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">
                      Lowongan Pekerjaan Tujuan
                    </span>
                    <h6 className="font-bold text-gray-900 text-base mt-0.5">
                      {moveProposalData.targetJobTitle || "Posisi Pekerjaan"}
                    </h6>
                  </div>
                  {moveProposalData.targetJobRegistrationNo && (
                    <span className="self-start sm:self-center px-2.5 py-1 bg-gray-100 font-mono font-bold text-xs text-gray-700 rounded-lg">
                      Ref: {moveProposalData.targetJobRegistrationNo}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-700 pt-1">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                    <span>
                      Customer:{" "}
                      <strong className="text-gray-900">
                        {moveProposalData.targetCustomerName || "-"}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                    <span>
                      Site:{" "}
                      <strong className="text-gray-900">
                        {moveProposalData.targetSiteName || "-"}
                      </strong>
                    </span>
                  </div>
                </div>

                {moveProposalData.note && (
                  <div className="mt-2.5 pt-2.5 border-t border-gray-100 bg-indigo-50/50 p-2.5 rounded-lg text-xs text-gray-800">
                    <span className="font-bold text-indigo-900">
                      Catatan / Rekomendasi Recruiter:
                    </span>
                    <p className="mt-0.5 text-gray-900 italic font-medium">
                      &ldquo;{moveProposalData.note}&rdquo;
                    </p>
                  </div>
                )}
              </div>

              {/* Action Buttons for Candidate */}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage("");
                    setIsAcceptMoveModalOpen(true);
                  }}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Terima Pemindahan Posisi</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage("");
                    setIsDeclineMoveModalOpen(true);
                  }}
                  className="px-4 py-2.5 bg-white hover:bg-red-50 text-red-600 hover:text-red-700 text-xs font-bold rounded-xl border border-red-200 shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Tolak Tawaran Pindah</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {moveProposalData.status === "ACCEPTED" && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-4 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <h6 className="font-bold text-sm text-emerald-950">
              Pemindahan Lowongan Disetujui
            </h6>
            <p className="text-xs text-emerald-800 mt-1">
              Anda telah menyetujui pemindahan proses seleksi ke lowongan{" "}
              <strong>{moveProposalData.targetJobTitle}</strong>. Lamaran baru Anda telah aktif dan dapat dipantau di menu My Applications.
            </p>
          </div>
        </div>
      )}

      {moveProposalData.status === "DECLINED" && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex items-start gap-3">
          <XCircle className="w-5 h-5 text-gray-500 shrink-0 mt-0.5" />
          <div>
            <h6 className="font-bold text-sm text-gray-900">
              Tawaran Pemindahan Lowongan Ditolak
            </h6>
            <p className="text-xs text-gray-700 mt-1">
              Anda telah menolak tawaran pemindahan ke {moveProposalData.targetJobTitle}. Menunggu tindak lanjut dari tim rekrutmen.
            </p>
            {moveProposalData.candidateDeclineReason && (
              <p className="text-xs text-gray-600 mt-1 italic">
                Alasan Anda: &ldquo;{moveProposalData.candidateDeclineReason}&rdquo;
              </p>
            )}
          </div>
        </div>
      )}

      {/* Accept Job Move Confirmation Modal */}
      {isAcceptMoveModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex justify-center items-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-indigo-600 to-blue-600 flex justify-between items-center text-white">
              <h4 className="text-base font-bold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-indigo-200" /> Konfirmasi Pemindahan Lowongan
              </h4>
              <button
                type="button"
                onClick={() => setIsAcceptMoveModalOpen(false)}
                className="p-1.5 text-white/80 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-gray-700 leading-relaxed">
                Apakah Anda yakin ingin menyetujui tawaran pemindahan proses rekrutmen ini?
              </p>

              <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                  Lowongan Baru
                </p>
                <h5 className="font-bold text-gray-900 text-sm">
                  {moveProposalData.targetJobTitle}
                </h5>
                <p className="text-xs text-gray-600">
                  Ref:{" "}
                  <span className="font-mono font-bold">
                    {moveProposalData.targetJobRegistrationNo}
                  </span>
                  {moveProposalData.targetCustomerName &&
                    ` • ${moveProposalData.targetCustomerName}`}
                  {moveProposalData.targetSiteName &&
                    ` • ${moveProposalData.targetSiteName}`}
                </p>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 leading-relaxed">
                <strong>Catatan Sistem:</strong> Lamaran lama Anda akan dialihkan dan Anda akan memulai proses seleksi untuk lowongan baru ini. Aturan sistem 1 lowongan aktif per NIK tetap terjaga.
              </div>

              {errorMessage && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 p-4 border-t border-gray-100 bg-gray-50/50">
              <button
                type="button"
                onClick={() => setIsAcceptMoveModalOpen(false)}
                disabled={isSubmittingMove}
                className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleAcceptMove}
                disabled={isSubmittingMove}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer"
              >
                {isSubmittingMove ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Ya, Setujui Pemindahan</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Decline Job Move Reason Modal */}
      {isDeclineMoveModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex justify-center items-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="p-5 border-b border-gray-100 bg-red-600 flex justify-between items-center text-white">
              <h4 className="text-base font-bold flex items-center gap-2">
                <XCircle className="w-5 h-5 text-red-200" /> Tolak Tawaran Pemindahan Lowongan
              </h4>
              <button
                type="button"
                onClick={() => setIsDeclineMoveModalOpen(false)}
                className="p-1.5 text-white/80 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-gray-700 leading-relaxed">
                Anda memilih untuk menolak pengalihan ke lowongan{" "}
                <strong>{moveProposalData.targetJobTitle}</strong>. Silakan sampaikan alasan penolakan untuk bahan pertimbangan tim rekrutmen.
              </p>

              <div>
                <label className="block text-xs font-bold text-gray-800 uppercase tracking-wider mb-1.5">
                  Alasan Penolakan Pindah Lowongan
                </label>
                <textarea
                  value={moveDeclineReason}
                  onChange={(e) => setMoveDeclineReason(e.target.value)}
                  placeholder="Contoh: Lokasi penempatan terlalu jauh, ketidaksesuaian kualifikasi, dsb..."
                  rows={4}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none text-gray-900"
                />
              </div>

              {errorMessage && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 p-4 border-t border-gray-100 bg-gray-50/50">
              <button
                type="button"
                onClick={() => setIsDeclineMoveModalOpen(false)}
                disabled={isSubmittingMove}
                className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeclineMove}
                disabled={isSubmittingMove}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer"
              >
                {isSubmittingMove ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mengirim...</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4" />
                    <span>Konfirmasi Tolak Tawaran Pindah</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
