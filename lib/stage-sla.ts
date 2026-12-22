export interface TimelineStageItem {
  stageId: string;
  status?: string | null;
  startDate?: string | Date | null;
  deadlineDate?: string | Date | null;
  stage?: {
    id?: string;
    name?: string | null;
    orderIndex?: number | null;
    slaDays?: number | null;
  } | null;
}

export interface HistoryLikeItem {
  stageId?: string | null;
  stageName?: string | null;
  date: string | Date;
  orderIndex?: number;
}

export interface StageSlaEvaluation {
  isOverdue: boolean;
  deadlineDate: string | null;
  overdueDays: number;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function calcOverdueCalendarDays(referenceDate: Date, deadline: Date): number {
  const refDay = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const dlDay = new Date(
    deadline.getFullYear(),
    deadline.getMonth(),
    deadline.getDate(),
  );
  return Math.max(0, Math.round((refDay.getTime() - dlDay.getTime()) / MS_PER_DAY));
}

function toValidDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

/**
 * Given chronologically sorted application history entries, maps each stageId
 * to the timestamp when the candidate moved OUT of that stage (i.e. entered the next stage).
 */
export function buildStageCompletionDateMap(
  history: HistoryLikeItem[] = [],
): Record<string, string> {
  if (!Array.isArray(history) || history.length === 0) return {};

  const sorted = [...history].sort((a, b) => {
    const tA = toValidDate(a?.date)?.getTime() ?? 0;
    const tB = toValidDate(b?.date)?.getTime() ?? 0;
    return tA - tB;
  });

  const completionMap: Record<string, string> = {};
  for (let i = 0; i < sorted.length; i++) {
    const curr = sorted[i];
    if (!curr?.stageId) continue;

    // Find the first subsequent entry belonging to a different stage
    for (let j = i + 1; j < sorted.length; j++) {
      const next = sorted[j];
      if (next?.stageId && next.stageId !== curr.stageId) {
        const parsedNext = toValidDate(next.date);
        if (parsedNext) {
          completionMap[curr.stageId] = parsedNext.toISOString();
        }
        break;
      }
    }
  }

  return completionMap;
}

/**
 * Evaluates whether a candidate's stage SLA is (or was) overdue.
 * - For an active stage (isCurrent = true): overdue when `now > deadlineDate` or timeline status is "Overdue".
 * - For a completed/past stage (isCurrent = false): overdue when `completedAt > deadlineDate`
 *   (the candidate finished/left this stage after its SLA deadline) or timeline status is "Overdue".
 */
export function evaluateStageSla(params: {
  stageId?: string | null;
  timeline?: TimelineStageItem[] | null;
  isCurrent: boolean;
  completedAt?: string | Date | null;
  now?: Date;
}): StageSlaEvaluation {
  const { stageId, timeline, isCurrent, completedAt, now = new Date() } = params;

  if (!stageId || !Array.isArray(timeline) || timeline.length === 0) {
    return { isOverdue: false, deadlineDate: null, overdueDays: 0 };
  }

  const tl = timeline.find((t) => t.stageId === stageId);
  if (!tl || !tl.deadlineDate) {
    return { isOverdue: false, deadlineDate: null, overdueDays: 0 };
  }

  // Explicitly unlimited SLA (slaDays === 0) never triggers overdue
  if (tl.stage?.slaDays === 0) {
    return { isOverdue: false, deadlineDate: null, overdueDays: 0 };
  }

  const deadline = toValidDate(tl.deadlineDate);
  if (!deadline) {
    return { isOverdue: false, deadlineDate: null, overdueDays: 0 };
  }

  const deadlineIso = deadline.toISOString();
  const statusIsOverdue = (tl.status || "").toLowerCase() === "overdue";

  if (isCurrent) {
    if (now.getTime() > deadline.getTime() || statusIsOverdue) {
      return {
        isOverdue: true,
        deadlineDate: deadlineIso,
        overdueDays: calcOverdueCalendarDays(now, deadline),
      };
    }
    return { isOverdue: false, deadlineDate: deadlineIso, overdueDays: 0 };
  }

  // Completed / past stage
  const completedDate = toValidDate(completedAt);
  if (completedDate && completedDate.getTime() > deadline.getTime()) {
    return {
      isOverdue: true,
      deadlineDate: deadlineIso,
      overdueDays: calcOverdueCalendarDays(completedDate, deadline),
    };
  }

  if (statusIsOverdue) {
    return {
      isOverdue: true,
      deadlineDate: deadlineIso,
      overdueDays: calcOverdueCalendarDays(now, deadline),
    };
  }

  return { isOverdue: false, deadlineDate: deadlineIso, overdueDays: 0 };
}
