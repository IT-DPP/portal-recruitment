import test from "node:test";
import assert from "node:assert/strict";
import { buildStageCompletionDateMap, evaluateStageSla } from "../stage-sla";

test("Stage SLA — detects overdue on both active stage and completed-late stage", () => {
  const timeline = [
    {
      stageId: "stage_1",
      status: "Completed",
      deadlineDate: "2026-12-09T08:00:00.000Z",
      stage: { slaDays: 3 },
    },
    {
      stageId: "stage_2",
      status: "In Progress",
      deadlineDate: "2026-12-16T08:00:00.000Z",
      stage: { slaDays: 5 },
    },
    {
      stageId: "stage_3",
      status: "Pending",
      deadlineDate: "2026-12-23T08:00:00.000Z",
      stage: { slaDays: 7 },
    },
  ];

  const history = [
    { stageId: "stage_1", stageName: "CV Screening", date: "2026-12-07T08:00:00.000Z" },
    { stageId: "stage_2", stageName: "Interview HR", date: "2026-12-09T08:00:00.000Z" },
    { stageId: "stage_3", stageName: "Psikotes", date: "2026-12-22T02:00:00.000Z" },
  ];

  const completionMap = buildStageCompletionDateMap(history);
  assert.equal(completionMap.stage_1, "2026-12-09T08:00:00.000Z");
  assert.equal(completionMap.stage_2, "2026-12-22T02:00:00.000Z");
  assert.equal(completionMap.stage_3, undefined);

  const now = new Date("2026-12-22T09:00:00.000Z");

  // Stage 1 completed on time (Dec 9 <= Dec 9)
  const s1 = evaluateStageSla({
    stageId: "stage_1",
    timeline,
    isCurrent: false,
    completedAt: completionMap.stage_1,
    now,
  });
  assert.equal(s1.isOverdue, false);

  // Stage 2 completed late (Dec 22 > Dec 16) -> OVERDUE!
  const s2 = evaluateStageSla({
    stageId: "stage_2",
    timeline,
    isCurrent: false,
    completedAt: completionMap.stage_2,
    now,
  });
  assert.equal(s2.isOverdue, true);
  assert.equal(s2.overdueDays, 6);

  // Stage 3 active & still before deadline (Dec 22 <= Dec 23) -> On track
  const s3Before = evaluateStageSla({
    stageId: "stage_3",
    timeline,
    isCurrent: true,
    now,
  });
  assert.equal(s3Before.isOverdue, false);

  // Stage 3 active & past deadline (Dec 26 > Dec 23) -> OVERDUE!
  const s3After = evaluateStageSla({
    stageId: "stage_3",
    timeline,
    isCurrent: true,
    now: new Date("2026-12-26T09:00:00.000Z"),
  });
  assert.equal(s3After.isOverdue, true);
  assert.equal(s3After.overdueDays, 3);
});

test("Stage SLA — safely ignores invalid or non-date values without throwing RangeError", () => {
  const brokenHistory = [
    { stageId: "stage_1", stageName: "CV Screening", date: {} as unknown as string },
    { stageId: "stage_2", stageName: "Interview HR", date: "invalid-date" },
    { stageId: "stage_3", stageName: "Psikotes", date: "2026-12-22T02:00:00.000Z" },
  ];

  const completionMap = buildStageCompletionDateMap(brokenHistory);
  assert.equal(completionMap.stage_1, undefined);
  assert.equal(completionMap.stage_2, "2026-12-22T02:00:00.000Z");
});
