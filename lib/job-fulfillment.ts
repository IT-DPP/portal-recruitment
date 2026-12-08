/**
 * Utilitas untuk mengevaluasi pemenuhan kuota kebutuhan (headcount) pada JobOpening.
 * Jika jumlah kandidat berstatus HIRED sudah mencapai atau melebihi kebutuhan,
 * lowongan wajib ditutup (CLOSED) dan tidak boleh tetap terbuka (ACTIVE).
 */

export function getJobRequiredQuota(
  jumlahPermintaan?: number | null,
  headcountTarget?: number | null
): number {
  if (typeof jumlahPermintaan === "number" && jumlahPermintaan > 0) {
    return jumlahPermintaan;
  }
  if (typeof headcountTarget === "number" && headcountTarget > 0) {
    return headcountTarget;
  }
  return 1;
}

export function isJobQuotaFulfilled(
  hiredCount: number,
  jumlahPermintaan?: number | null,
  headcountTarget?: number | null
): boolean {
  const required = getJobRequiredQuota(jumlahPermintaan, headcountTarget);
  return hiredCount >= required;
}

export interface CandidateApplicationRuleInput {
  status?: string | null;
  deletedAt?: Date | string | null;
  currentStageId?: string | null;
  job?: {
    status?: string | null;
    deletedAt?: Date | string | null;
    jumlahPermintaan?: number | null;
    headcountTarget?: number | null;
    headcountFulfilled?: number | null;
  } | null;
}

/**
 * Menentukan apakah sebuah lamaran masih memblokir kandidat (aturan 1 lowongan per NIK)
 * untuk melamar lowongan lain yang masih dibuka.
 *
 * - Lamaran yang dihapus (soft-delete), REJECTED, atau WITHDRAWN TIDAK memblokir.
 * - Lamaran ACTIVE hanya memblokir jika lowongan masih terbuka (ACTIVE / OVERDUE),
 *   belum dihapus, dan kuota kebutuhannya belum terpenuhi. Jika lowongan sudah CLOSED
 *   (ditutup manual atau kuota telah terpenuhi), kandidat yang tidak berstatus HIRED
 *   bebas melamar ke lowongan lain yang masih terbuka.
 * - Lamaran berstatus HIRED (selama tidak dihapus) tetap memblokir.
 */
export function isBlockingActiveApplication(
  app?: CandidateApplicationRuleInput | null
): boolean {
  if (!app || app.deletedAt) return false;
  if (!app.job || app.job.deletedAt) return false;

  if (app.status === "REJECTED" || app.status === "WITHDRAWN") {
    return false;
  }

  if (app.status === "HIRED") {
    return true;
  }

  if (app.status === "ACTIVE") {
    if (app.job.status === "CLOSED" || app.job.status === "DRAFT") {
      return false;
    }
    if (
      typeof app.job.headcountFulfilled === "number" &&
      isJobQuotaFulfilled(
        app.job.headcountFulfilled,
        app.job.jumlahPermintaan,
        app.job.headcountTarget
      )
    ) {
      return false;
    }
    return app.job.status === "ACTIVE" || app.job.status === "OVERDUE";
  }

  return false;
}
