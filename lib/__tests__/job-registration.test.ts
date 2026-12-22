import test from "node:test";
import assert from "node:assert/strict";
import {
  formatJobRegistrationNumber,
  computeNextRegistrationSequence,
  monthToRoman,
} from "../job-registration";

test("Job Registration — formats Roman months and padded sequence correctly", () => {
  assert.equal(monthToRoman(0), "I");
  assert.equal(monthToRoman(2), "III");
  assert.equal(monthToRoman(4), "V");
  assert.equal(monthToRoman(11), "XII");

  const march2023 = new Date(2023, 2, 15);
  assert.equal(
    formatJobRegistrationNumber("D1", 23, march2023),
    "D1/023/DPP/III/2023",
  );

  const may2024 = new Date(2024, 4, 10);
  assert.equal(
    formatJobRegistrationNumber("D0", 6, may2024),
    "D0/006/DPP/V/2024",
  );

  const dec2026 = new Date(2026, 11, 22);
  assert.equal(
    formatJobRegistrationNumber("D1", 1, dec2026),
    "D1/001/DPP/XII/2026",
  );
});

test("Job Registration — increments sequence independently per prefix (D1 vs D0)", () => {
  // Default to 1 (001) when no matching registrations exist
  assert.equal(computeNextRegistrationSequence([], "D1"), 1);
  assert.equal(computeNextRegistrationSequence([], "D0"), 1);

  const existing = [
    "REQ/MINE-OPS/KPC/2026/001",
    "D1/001/DPP/V/2024",
    "D1/002/DPP/VI/2024",
    "D1/023/DPP/III/2023",
    "D0/006/DPP/V/2024",
  ];

  assert.equal(computeNextRegistrationSequence(existing, "D1"), 24);
  assert.equal(computeNextRegistrationSequence(existing, "D0"), 7);
});
