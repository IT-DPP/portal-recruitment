import test from "node:test";
import assert from "node:assert/strict";
import { hashField, encryptField, decryptField } from "../crypto";
import {
  getJobRequiredQuota,
  isJobQuotaFulfilled,
  isBlockingActiveApplication,
  isApplicationLockedByClosedJob,
} from "../job-fulfillment";

test("Bulk Candidate Import — NIK Validation & Formatting", () => {
  const sanitizeNik = (raw: string) => raw.replace(/\D/g, "");

  // Valid 16-digit NIK
  const validNik = "6403061205900001";
  assert.equal(sanitizeNik(validNik).length, 16);

  // Formatted with dashes/spaces
  const formattedNik = "6403-0612-0590-0001";
  assert.equal(sanitizeNik(formattedNik), "6403061205900001");
  assert.equal(sanitizeNik(formattedNik).length, 16);

  // Invalid NIK (short)
  const shortNik = "123456";
  assert.notEqual(sanitizeNik(shortNik).length, 16);

  // Invalid NIK (contains non-numeric only)
  const emptyNik = "ABC-XYZ";
  assert.equal(sanitizeNik(emptyNik).length, 0);
});

test("Bulk Candidate Import — PDP Encryption and Blind Indexing", () => {
  const rawNik = "6403061205900004";
  const rawKk = "6403061205900005";

  // Blind index hash must be deterministic
  const hash1 = hashField(rawNik);
  const hash2 = hashField(rawNik);
  assert.equal(hash1, hash2);
  assert.ok(hash1 && hash1.length === 64); // SHA-256 hex string

  // Different NIKs produce distinct blind index hashes
  const diffHash = hashField("6403061205900009");
  assert.notEqual(hash1, diffHash);

  // AES-256-GCM Encryption
  const encryptedNik = encryptField(rawNik);
  assert.ok(encryptedNik?.startsWith("enc:v1:"));
  assert.notEqual(encryptedNik, rawNik);

  // Decryption recovers plaintext perfectly
  const decryptedNik = decryptField(encryptedNik);
  assert.equal(decryptedNik, rawNik);

  // KK encryption
  const encryptedKk = encryptField(rawKk);
  assert.ok(encryptedKk?.startsWith("enc:v1:"));
  assert.equal(decryptField(encryptedKk), rawKk);
});

test("Bulk Actions — Offering Letter Lock Guard Logic", () => {
  // Candidate in stage_6 cannot be moved if status != "ACCEPTED"
  const evaluateOfferingLock = (currentStageId: string, targetStageId: string, candidateStatus?: string) => {
    if (currentStageId === "stage_6" && targetStageId !== "stage_6" && targetStageId !== "Rejected") {
      if (candidateStatus !== "ACCEPTED") {
        return { allowed: false, reason: "Offering belum disetujui" };
      }
    }
    return { allowed: true };
  };

  // Blocked if pending
  assert.equal(evaluateOfferingLock("stage_6", "stage_7", "PENDING").allowed, false);
  assert.equal(evaluateOfferingLock("stage_6", "stage_7", undefined).allowed, false);

  // Blocked if declined
  assert.equal(evaluateOfferingLock("stage_6", "stage_7", "DECLINED").allowed, false);

  // Allowed if accepted
  assert.equal(evaluateOfferingLock("stage_6", "stage_7", "ACCEPTED").allowed, true);

  // Rejection is always allowed even if offering not accepted
  assert.equal(evaluateOfferingLock("stage_6", "Rejected", "DECLINED").allowed, true);

  // Other stages are unaffected by offering lock
  assert.equal(evaluateOfferingLock("stage_1", "stage_2", undefined).allowed, true);
  assert.equal(evaluateOfferingLock("stage_2", "stage_3", undefined).allowed, true);
});

test("Bulk Actions — Standardized Rejection Reason Handling", () => {
  const standardizeReason = (selected: string, custom?: string) => {
    if (selected === "Lainnya") {
      return (custom || "").trim() || "Kualifikasi belum sesuai kebutuhan";
    }
    return selected.trim() || "Kualifikasi belum sesuai kebutuhan";
  };

  assert.equal(
    standardizeReason("Kualifikasi Belum Sesuai Kebutuhan Klien"),
    "Kualifikasi Belum Sesuai Kebutuhan Klien"
  );
  assert.equal(
    standardizeReason("Hasil MCU Unfit / Tidak Lolos Standar Medis Klien"),
    "Hasil MCU Unfit / Tidak Lolos Standar Medis Klien"
  );
  assert.equal(
    standardizeReason("Lainnya", "Gagal verifikasi SKCK"),
    "Gagal verifikasi SKCK"
  );
  assert.equal(
    standardizeReason("Lainnya", ""),
    "Kualifikasi belum sesuai kebutuhan"
  );
});

test("Pipeline Stage Guard — Rejection Terminal State Lock (Archived Integrity)", () => {
  const evaluateStageTransition = (
    currentStatus: string,
    targetStageId: string
  ) => {
    if (currentStatus === "REJECTED") {
      return {
        allowed: false,
        error:
          "Lamaran kandidat ini telah ditolak (Archived). Kandidat yang telah ditolak tidak dapat dipindahkan kembali ke pipeline rekrutmen aktif.",
      };
    }
    return { allowed: true };
  };

  // Blocked for any transition when status is REJECTED
  assert.equal(evaluateStageTransition("REJECTED", "stage_1").allowed, false);
  assert.equal(evaluateStageTransition("REJECTED", "stage_2").allowed, false);
  assert.equal(evaluateStageTransition("REJECTED", "Hired").allowed, false);
  assert.equal(evaluateStageTransition("REJECTED", "stage_8").allowed, false);

  // Allowed when status is ACTIVE
  assert.equal(evaluateStageTransition("ACTIVE", "stage_2").allowed, true);
  assert.equal(evaluateStageTransition("ACTIVE", "Hired").allowed, true);
  assert.equal(evaluateStageTransition("ACTIVE", "Rejected").allowed, true);
});

test("Job Fulfillment Guard — Auto-Close Evaluation when Quota is Met", () => {
  assert.equal(getJobRequiredQuota(3, 1), 3);
  assert.equal(getJobRequiredQuota(0, 5), 5);
  assert.equal(getJobRequiredQuota(null, null), 1);

  // Not yet fulfilled -> stays open
  assert.equal(isJobQuotaFulfilled(0, 3), false);
  assert.equal(isJobQuotaFulfilled(2, 3), false);

  // Fulfilled or exceeded -> must be closed
  assert.equal(isJobQuotaFulfilled(3, 3), true);
  assert.equal(isJobQuotaFulfilled(4, 3), true);
  assert.equal(isJobQuotaFulfilled(1, 1), true);
});

test("Candidate 1-Job-Per-NIK Rule — Closed/Fulfilled/Rejected Apps Do Not Block Other Open Jobs", () => {
  // Active application on an open ACTIVE job -> BLOCKS applying to another job
  assert.equal(
    isBlockingActiveApplication({
      status: "ACTIVE",
      deletedAt: null,
      job: { status: "ACTIVE", deletedAt: null, jumlahPermintaan: 2, headcountFulfilled: 0 },
    }),
    true
  );

  // Active application on an OVERDUE (still open) job -> BLOCKS
  assert.equal(
    isBlockingActiveApplication({
      status: "ACTIVE",
      deletedAt: null,
      job: { status: "OVERDUE", deletedAt: null, jumlahPermintaan: 2, headcountFulfilled: 1 },
    }),
    true
  );

  // Active application on a CLOSED job (manual close or quota fulfilled by other candidates) -> DOES NOT BLOCK
  assert.equal(
    isBlockingActiveApplication({
      status: "ACTIVE",
      deletedAt: null,
      job: { status: "CLOSED", deletedAt: null, jumlahPermintaan: 1, headcountFulfilled: 1 },
    }),
    false
  );

  // Active application on an ACTIVE job whose quota is already fulfilled -> DOES NOT BLOCK
  assert.equal(
    isBlockingActiveApplication({
      status: "ACTIVE",
      deletedAt: null,
      job: { status: "ACTIVE", deletedAt: null, jumlahPermintaan: 1, headcountFulfilled: 1 },
    }),
    false
  );

  // REJECTED or WITHDRAWN applications -> DO NOT BLOCK
  assert.equal(
    isBlockingActiveApplication({
      status: "REJECTED",
      deletedAt: null,
      job: { status: "ACTIVE", deletedAt: null, jumlahPermintaan: 2, headcountFulfilled: 0 },
    }),
    false
  );
  assert.equal(
    isBlockingActiveApplication({
      status: "WITHDRAWN",
      deletedAt: null,
      job: { status: "ACTIVE", deletedAt: null, jumlahPermintaan: 2, headcountFulfilled: 0 },
    }),
    false
  );

  // Soft-deleted application or soft-deleted job -> DOES NOT BLOCK
  assert.equal(
    isBlockingActiveApplication({
      status: "ACTIVE",
      deletedAt: new Date(),
      job: { status: "ACTIVE", deletedAt: null },
    }),
    false
  );
  assert.equal(
    isBlockingActiveApplication({
      status: "ACTIVE",
      deletedAt: null,
      job: { status: "ACTIVE", deletedAt: new Date() },
    }),
    false
  );

  // HIRED candidate -> BLOCKS applying to another job
  assert.equal(
    isBlockingActiveApplication({
      status: "HIRED",
      deletedAt: null,
      currentStageId: "stage_10",
      job: { status: "CLOSED", deletedAt: null, jumlahPermintaan: 1, headcountFulfilled: 1 },
    }),
    true
  );
});

test("Closed Job Recruiter Guard — Locks Non-Hired Candidates but Allows Hired Onboarding", () => {
  // Active candidate on ACTIVE job -> editable
  assert.equal(isApplicationLockedByClosedJob("ACTIVE", "ACTIVE"), false);

  // Active (non-hired) candidate on CLOSED job -> LOCKED (archived)
  assert.equal(isApplicationLockedByClosedJob("ACTIVE", "CLOSED"), true);

  // Rejected candidate on any job -> LOCKED (archived)
  assert.equal(isApplicationLockedByClosedJob("REJECTED", "ACTIVE"), true);
  assert.equal(isApplicationLockedByClosedJob("REJECTED", "CLOSED"), true);

  // HIRED candidate on CLOSED job (e.g. PKWT onboarding after quota fulfilled) -> STILL EDITABLE
  assert.equal(isApplicationLockedByClosedJob("HIRED", "CLOSED"), false);
});

