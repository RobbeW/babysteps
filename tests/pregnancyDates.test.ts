import assert from "node:assert/strict";
import test from "node:test";
import { addDays, calculatePregnancyProgress, differenceInCalendarDays, isBirthPhase } from "@/lib/pregnancyDates";

process.env.TZ = "Europe/Brussels";

const lmp = "2026-03-01";
const onDay = (day: number) =>
  calculatePregnancyProgress({ dating_method: "last_menstrual_period", last_menstrual_period: lmp, today: addDays(lmp, day) });

test("day 0, 279, 280 and 281", () => {
  for (const [day, week, rest, untilDue, postpartum] of [
    [0, 0, 0, 280, false],
    [279, 39, 6, 1, false],
    [280, 40, 0, 0, false],
    [281, 40, 1, -1, true]
  ] as const) {
    const progress = onDay(day);
    assert.equal(progress.days_pregnant, day);
    assert.equal(progress.current_week, week);
    assert.equal(progress.days_in_week, rest);
    assert.equal(progress.days_until_due_date, untilDue);
    assert.equal(progress.is_postpartum, postpartum);
    assert.equal(isBirthPhase(progress), postpartum);
    assert.equal(progress.is_before_pregnancy, false);
  }
});

test("clock changes do not shorten or lengthen a day", () => {
  assert.equal(differenceInCalendarDays("2027-03-27", "2027-03-29"), 2);
  assert.equal(differenceInCalendarDays("2026-10-24", "2026-10-26"), 2);
  assert.equal(addDays("2027-03-27", 1), "2027-03-28");
  assert.equal(addDays("2026-10-25", 1), "2026-10-26");
});

test("leap day counts", () => {
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(differenceInCalendarDays("2028-02-28", "2028-03-01"), 2);
  const progress = calculatePregnancyProgress({ dating_method: "due_date", due_date: "2028-02-29", today: "2028-02-29" });
  assert.equal(progress.days_pregnant, 280);
});
