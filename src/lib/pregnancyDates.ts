const dayInMs = 24 * 60 * 60 * 1000;
const pregnancyLengthDays = 280;

export type PregnancyDatingMethod = "last_menstrual_period" | "due_date";

export type PregnancyProgress = {
  dating_method: PregnancyDatingMethod;
  last_menstrual_period: string | null;
  due_date: string;
  pregnancy_start_date: string;
  days_pregnant: number;
  current_week: number;
  days_in_week: number;
  trimester: 1 | 2 | 3 | null;
  days_until_due_date: number;
  is_before_pregnancy: boolean;
  is_postpartum: boolean;
  birth_date?: string | null;
};

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayIsoDate(now = new Date()): string {
  return toIsoDate(now);
}

export function parseIsoDate(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);

  if (!year || !month || !day) {
    throw new Error(`Invalid ISO date: ${date}`);
  }

  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function addDays(date: string, days: number): string {
  const parsed = parseIsoDate(date);
  parsed.setDate(parsed.getDate() + days);
  return toIsoDate(parsed);
}

export function differenceInCalendarDays(startDate: string, endDate: string): number {
  const start = parseIsoDate(startDate);
  const end = parseIsoDate(endDate);
  // Compare calendar dates without a local clock change shortening or extending a day.
  const startDay = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return (endDay - startDay) / dayInMs;
}

export function dueDateFromLastMenstrualPeriod(lastMenstrualPeriod: string): string {
  return addDays(lastMenstrualPeriod, pregnancyLengthDays);
}

export function lastMenstrualPeriodFromDueDate(dueDate: string): string {
  return addDays(dueDate, -pregnancyLengthDays);
}

function trimesterForWeek(week: number): PregnancyProgress["trimester"] {
  if (week < 1 || week > 40) {
    return null;
  }
  if (week <= 12) {
    return 1;
  }
  if (week <= 27) {
    return 2;
  }
  return 3;
}

export function calculatePregnancyProgress(options: {
  dating_method: PregnancyDatingMethod;
  last_menstrual_period?: string | null;
  due_date?: string | null;
  today?: string;
}): PregnancyProgress {
  const today = options.today ?? todayIsoDate();
  const lastMenstrualPeriod =
    options.dating_method === "last_menstrual_period"
      ? options.last_menstrual_period
      : options.due_date
        ? lastMenstrualPeriodFromDueDate(options.due_date)
        : null;

  if (!lastMenstrualPeriod) {
    throw new Error("Last menstrual period or due date is required.");
  }

  const dueDate =
    options.dating_method === "last_menstrual_period"
      ? dueDateFromLastMenstrualPeriod(lastMenstrualPeriod)
      : options.due_date ?? dueDateFromLastMenstrualPeriod(lastMenstrualPeriod);
  const rawDaysPregnant = differenceInCalendarDays(lastMenstrualPeriod, today);
  const daysPregnant = Math.max(0, rawDaysPregnant);
  const currentWeek = Math.min(50, Math.floor(daysPregnant / 7));
  const daysInWeek = daysPregnant % 7;

  return {
    dating_method: options.dating_method,
    last_menstrual_period: lastMenstrualPeriod,
    due_date: dueDate,
    pregnancy_start_date: lastMenstrualPeriod,
    days_pregnant: daysPregnant,
    current_week: currentWeek,
    days_in_week: daysInWeek,
    trimester: trimesterForWeek(currentWeek),
    days_until_due_date: differenceInCalendarDays(today, dueDate),
    is_before_pregnancy: rawDaysPregnant < 0,
    is_postpartum: rawDaysPregnant > pregnancyLengthDays
  };
}

export function formatLocalDate(date: string): string {
  return new Intl.DateTimeFormat("nl-BE", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(parseIsoDate(date));
}

export function planningWeek(progress: PregnancyProgress | null | undefined): number | null {
  return progress && !progress.is_before_pregnancy && !progress.is_postpartum && !progress.birth_date ? progress.current_week : null;
}

// Past the due date or with a saved birth date. Before the calculated start nothing changes.
export function isBirthPhase(progress: PregnancyProgress | null | undefined): boolean {
  return !!progress && !progress.is_before_pregnancy && (progress.is_postpartum || !!progress.birth_date);
}

export function canAddBirthDate(progress: PregnancyProgress | null | undefined): boolean {
  return !!progress && !progress.is_before_pregnancy && !progress.birth_date && (progress.current_week >= 37 || progress.is_postpartum);
}

export function pregnancyProgressLabel(progress: PregnancyProgress): string {
  if (progress.is_before_pregnancy) {
    return "Je planning begint later.";
  }

  if (progress.birth_date) {
    return `Geboren op ${formatLocalDate(progress.birth_date)}`;
  }

  if (progress.is_postpartum) {
    return `Je uitgerekende datum was ${formatLocalDate(progress.due_date)}.`;
  }

  const weeks = progress.current_week === 1 ? "week" : "weken";
  const days = progress.days_in_week === 1 ? "dag" : "dagen";
  return `${progress.current_week} ${weeks} en ${progress.days_in_week} ${days}`;
}
