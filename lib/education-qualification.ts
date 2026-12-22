export interface EducationQualificationOption {
  value: string;
  label: string;
  shortLabel: string;
}

export const EDUCATION_QUALIFICATION_OPTIONS: EducationQualificationOption[] = [
  { value: "SD", label: "SD / Sederajat", shortLabel: "SD" },
  { value: "SMP", label: "SMP / Sederajat", shortLabel: "SMP" },
  { value: "SMA/SMK", label: "SMA / SMK / Sederajat", shortLabel: "SMA/SMK" },
  { value: "D3", label: "Diploma 3 (D3)", shortLabel: "D3" },
  { value: "D4", label: "Diploma 4 (D4)", shortLabel: "D4" },
  { value: "S1", label: "Sarjana (S1)", shortLabel: "S1" },
  { value: "S2", label: "Magister (S2)", shortLabel: "S2" },
  { value: "S3", label: "Doktor (S3)", shortLabel: "S3" },
];

const CANONICAL_ORDER = EDUCATION_QUALIFICATION_OPTIONS.map((o) => o.value);

/**
 * Normalizes any raw education string (from candidate profile, seed data, or legacy input)
 * into one of the canonical values in EDUCATION_QUALIFICATION_OPTIONS.
 */
export function normalizeEducationLevel(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return null;

  if (cleaned === "S3" || cleaned.includes("DOKTOR") || cleaned.includes("PHD") || cleaned.includes("STRATA 3")) {
    return "S3";
  }
  if (cleaned === "S2" || cleaned.includes("MAGISTER") || cleaned.includes("MASTER") || cleaned.includes("STRATA 2")) {
    return "S2";
  }
  if (cleaned === "S1" || cleaned.includes("SARJANA") || cleaned.includes("STRATA 1")) {
    return "S1";
  }
  if (cleaned === "D4" || cleaned.includes("DIPLOMA 4") || cleaned.includes("D-IV") || cleaned.includes("DIV")) {
    return "D4";
  }
  if (cleaned === "D3" || cleaned.includes("DIPLOMA 3") || cleaned.includes("D-III") || cleaned.includes("DIII")) {
    return "D3";
  }
  if (
    cleaned === "SMA/SMK" ||
    cleaned.includes("SMA") ||
    cleaned.includes("SMK") ||
    cleaned.includes("SLTA") ||
    cleaned === "MA" ||
    cleaned.includes("SEDERAJAT (SLTA)")
  ) {
    return "SMA/SMK";
  }
  if (cleaned === "SMP" || cleaned.includes("SMP") || cleaned.includes("SLTP") || cleaned.includes("MTS")) {
    return "SMP";
  }
  if (cleaned === "SD" || cleaned.startsWith("SD/") || cleaned.startsWith("SD ") || cleaned === "MI") {
    return "SD";
  }

  return raw.trim();
}

/**
 * Deduplicates and orders a list of allowed education values using the canonical ladder order.
 */
export function normalizeAllowedEducations(list?: string[] | null): string[] {
  if (!Array.isArray(list) || list.length === 0) return [];
  const normalizedSet = new Set<string>();
  for (const item of list) {
    const norm = normalizeEducationLevel(item);
    if (norm) normalizedSet.add(norm);
  }
  return Array.from(normalizedSet).sort((a, b) => {
    const idxA = CANONICAL_ORDER.indexOf(a);
    const idxB = CANONICAL_ORDER.indexOf(b);
    if (idxA === -1 && idxB === -1) return a.localeCompare(b);
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });
}

/**
 * Evaluates whether a candidate's latestEducation satisfies a job's allowedEducations checkboxes.
 * Backward compatible: if allowedEducations is empty/unset (legacy jobs), all levels are allowed.
 */
export function isCandidateEducationEligible(
  allowedEducations?: string[] | null,
  candidateEducation?: string | null,
): {
  eligible: boolean;
  hasRestriction: boolean;
  normalizedCandidateEducation: string | null;
  allowedList: string[];
} {
  const allowedList = normalizeAllowedEducations(allowedEducations);
  const normalizedCandidateEducation = normalizeEducationLevel(candidateEducation);

  if (allowedList.length === 0) {
    return {
      eligible: true,
      hasRestriction: false,
      normalizedCandidateEducation,
      allowedList,
    };
  }

  if (!normalizedCandidateEducation) {
    return {
      eligible: false,
      hasRestriction: true,
      normalizedCandidateEducation: null,
      allowedList,
    };
  }

  const eligible = allowedList.some(
    (allowed) => allowed.toUpperCase() === normalizedCandidateEducation.toUpperCase(),
  );

  return {
    eligible,
    hasRestriction: true,
    normalizedCandidateEducation,
    allowedList,
  };
}

export function formatAllowedEducations(allowedEducations?: string[] | null): string {
  const list = normalizeAllowedEducations(allowedEducations);
  if (list.length === 0) return "Semua Jenjang Pendidikan";
  return list.join(", ");
}
