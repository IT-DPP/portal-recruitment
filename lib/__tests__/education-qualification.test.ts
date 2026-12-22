import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeEducationLevel,
  normalizeAllowedEducations,
  isCandidateEducationEligible,
  formatAllowedEducations,
} from "../education-qualification";

test("Education Qualification — normalizes canonical and legacy education strings", () => {
  assert.equal(normalizeEducationLevel("SMA/SMK"), "SMA/SMK");
  assert.equal(normalizeEducationLevel("SLTA"), "SMA/SMK");
  assert.equal(normalizeEducationLevel("SMK Teknik"), "SMA/SMK");
  assert.equal(normalizeEducationLevel("Diploma 3 (D3)"), "D3");
  assert.equal(normalizeEducationLevel("Sarjana (S1)"), "S1");
  assert.equal(normalizeEducationLevel("SMP/Sederajat"), "SMP");
  assert.equal(normalizeEducationLevel("SD/Sederajat"), "SD");
  assert.equal(normalizeEducationLevel(""), null);
});

test("Education Qualification — enforces checked levels and blocks unchecked levels", () => {
  const allowed = ["D3", "S1"];

  const passD3 = isCandidateEducationEligible(allowed, "D3");
  assert.equal(passD3.eligible, true);
  assert.equal(passD3.hasRestriction, true);

  const passS1Legacy = isCandidateEducationEligible(allowed, "Sarjana (S1)");
  assert.equal(passS1Legacy.eligible, true);

  const blockedSma = isCandidateEducationEligible(allowed, "SMA/SMK");
  assert.equal(blockedSma.eligible, false);
  assert.equal(blockedSma.normalizedCandidateEducation, "SMA/SMK");

  const blockedS2 = isCandidateEducationEligible(allowed, "S2");
  assert.equal(blockedS2.eligible, false);

  const blockedEmpty = isCandidateEducationEligible(allowed, "");
  assert.equal(blockedEmpty.eligible, false);
  assert.equal(blockedEmpty.normalizedCandidateEducation, null);
});

test("Education Qualification — allows all levels when allowedEducations is empty (legacy jobs)", () => {
  const res = isCandidateEducationEligible([], "SMA/SMK");
  assert.equal(res.eligible, true);
  assert.equal(res.hasRestriction, false);
  assert.equal(formatAllowedEducations([]), "Semua Jenjang Pendidikan");
});

test("Education Qualification — orders and formats allowed educations canonically", () => {
  const ordered = normalizeAllowedEducations(["S1", "SMA/SMK", "D3", "S1"]);
  assert.deepEqual(ordered, ["SMA/SMK", "D3", "S1"]);
  assert.equal(formatAllowedEducations(["S1", "D3"]), "D3, S1");
});
