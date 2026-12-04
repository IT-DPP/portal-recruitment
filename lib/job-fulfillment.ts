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
