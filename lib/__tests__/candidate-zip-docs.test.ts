import test from "node:test";
import assert from "node:assert/strict";
import { collectCandidateZipEntries } from "../candidate-zip-docs";

test("Candidate ZIP Docs — collects profile docs and all candidate + recruiter docs from CV Screening to PKWT", () => {
  const entries = collectCandidateZipEntries({
    profileDocuments: [
      {
        documentType: "ktp",
        objectKey: "candidates/u1/profile/ktp.pdf",
        mimeType: "application/pdf",
      },
      {
        documentType: "cv",
        objectKey: "candidates/u1/profile/cv.pdf",
        mimeType: "application/pdf",
      },
    ],
    applications: [
      {
        id: "app_1",
        job: { noRegistrasi: "D1/001/DPP/XII/2026" },
        stageData: {
          bnspValidation: {
            file: { objectKey: "applications/j1/c1/stage_1/bnsp.pdf", name: "bnsp.pdf" },
          },
          hrInterview: {
            file: { objectKey: "applications/j1/c1/stage_2/hr-form.pdf", name: "hr-form.pdf" },
            resultFile: { objectKey: "applications/j1/c1/stage_2/hr-result.pdf", name: "hr-result.pdf" },
          },
          psikotes: {
            file: { objectKey: "applications/j1/c1/stage_3/psikotes.pdf", name: "psikotes.pdf" },
          },
          testSkill: {
            proofs: [
              {
                title: "Praktik Alat Berat",
                file: { objectKey: "applications/j1/c1/stage_4/proof1.jpg", name: "proof1.jpg" },
              },
            ],
            resultFile: { objectKey: "applications/j1/c1/stage_4/skill-result.pdf", name: "skill-result.pdf" },
          },
          userInterview: {
            file: { objectKey: "applications/j1/c1/stage_5/user-intv.pdf", name: "user-intv.pdf" },
          },
          offeringLetter: {
            file: { objectKey: "applications/j1/c1/stage_6/ol-draft.pdf", name: "ol-draft.pdf" },
            candidateResponse: {
              signedFile: { objectKey: "applications/j1/c1/stage_6/ol-signed.pdf", name: "ol-signed.pdf" },
            },
          },
          mcu: {
            pengantarFile: { objectKey: "applications/j1/c1/stage_7/mcu-pengantar.pdf", name: "mcu-pengantar.pdf" },
            candidateProof: {
              file: { objectKey: "applications/j1/c1/stage_7/mcu-hasil-kandidat.pdf", name: "mcu-hasil-kandidat.pdf" },
            },
            followUpFile: { objectKey: "applications/j1/c1/stage_7/mcu-followup.pdf", name: "mcu-followup.pdf" },
          },
          trainingDocs: [
            {
              title: "Sertifikat Training",
              objectKey: "applications/j1/c1/stage_8/training-cert.pdf",
              name: "training-cert.pdf",
            },
          ],
          // Legacy duplicate should be deduplicated
          trainingUser: {
            file: { objectKey: "applications/j1/c1/stage_8/training-cert.pdf", name: "training-cert.pdf" },
          },
          inductionDocs: [
            {
              title: "Berita Acara Induksi",
              objectKey: "applications/j1/c1/stage_9/induksi-ba.pdf",
              name: "induksi-ba.pdf",
            },
          ],
          pkwtDocs: [
            {
              title: "Kontrak PKWT Final",
              objectKey: "applications/j1/c1/stage_10/pkwt-final.pdf",
              name: "pkwt-final.pdf",
            },
          ],
          pkwt: {
            safetyFile: { objectKey: "applications/j1/c1/stage_10/safety.pdf", name: "safety.pdf" },
          },
          messages: [
            {
              sender: "CANDIDATE",
              attachment: { objectKey: "applications/app_1/chat/sim-b2.jpg", name: "sim-b2.jpg" },
            },
            {
              sender: "RECRUITER",
              attachment: { objectKey: "applications/app_1/chat/jadwal.pdf", name: "jadwal.pdf" },
            },
          ],
        },
        offeringLetter: {
          // Relational duplicates should be deduplicated cleanly
          documentKey: "applications/j1/c1/stage_6/ol-draft.pdf",
          signedDocumentKey: "applications/j1/c1/stage_6/ol-signed.pdf",
        },
      },
    ],
  });

  const folders = new Set(entries.map((e) => e.folder));
  assert.ok(folders.has("00_Dokumen_Profil"));
  assert.ok(folders.has("01_CV_Screening"));
  assert.ok(folders.has("02_Interview_HR"));
  assert.ok(folders.has("03_Psikotes"));
  assert.ok(folders.has("04_Test_Skill"));
  assert.ok(folders.has("05_Interview_User"));
  assert.ok(folders.has("06_Offering_Letter"));
  assert.ok(folders.has("07_MCU"));
  assert.ok(folders.has("08_Training"));
  assert.ok(folders.has("09_Induction"));
  assert.ok(folders.has("10_PKWT"));
  assert.ok(folders.has("11_Lampiran_Chat"));

  // Exact count: 2 profile + 1 bnsp + 2 hr + 1 psi + 2 skill + 1 user + 2 ol + 3 mcu + 1 train + 1 ind + 2 pkwt + 2 chat = 20
  assert.equal(entries.length, 20);

  // Verify uploader attribution for mixed stages
  const olEntries = entries.filter((e) => e.folder === "06_Offering_Letter");
  assert.deepEqual(
    olEntries.map((e) => e.uploadedBy),
    ["Admin/Recruiter", "Kandidat"],
  );

  const chatEntries = entries.filter((e) => e.folder === "11_Lampiran_Chat");
  assert.deepEqual(
    chatEntries.map((e) => e.uploadedBy),
    ["Kandidat", "Admin/Recruiter"],
  );
});
