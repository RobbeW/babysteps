import assert from "node:assert/strict";
import test from "node:test";
import {
  conditionalTaskIds,
  isBirthTask,
  selectFocusItems,
  type TimelineItemView
} from "@/db/repositories/timelineRepository";
import { selectTipOfDay } from "@/db/repositories/tipRepository";
import { purchasesSeed, timelineSeed, tipsSeed } from "@/db/repositories/seedRepository";
import { purchaseCopy, timelineCopy, tipCopy } from "@/data/copy";
import { getTimelineTaskPresentation } from "@/features/timeline/timelineTaskPresentation";
import { addDays } from "@/lib/pregnancyDates";

const items: TimelineItemView[] = timelineSeed.items.map((item) => ({
  ...item,
  completed: false,
  completed_at: null,
  hidden: false,
  assigned_to: null,
  state_updated_at: null
}));

test("birth tasks are always labelled around the birth", () => {
  const birthTasks = items.filter(isBirthTask);
  assert.ok(birthTasks.length > 0);
  for (const item of birthTasks.filter((task) => !conditionalTaskIds.has(task.id))) {
    for (const currentWeek of [null, 20, 40, 42]) {
      assert.equal(getTimelineTaskPresentation(item, { currentWeek }).timingLabel, "Rond de geboorte");
    }
  }
});

test("birth tasks wait while other tasks qualify", () => {
  assert.ok(selectFocusItems(items, 39, items.length).every((item) => !isBirthTask(item)));
  assert.ok(selectFocusItems(items.filter(isBirthTask), 39).length > 0);
});

test("the conditional task is never pushed and has its own label", () => {
  assert.ok(conditionalTaskIds.size > 0);
  for (const id of conditionalTaskIds) {
    const item = items.find((task) => task.id === id);
    assert.ok(item, id);
    const presentation = getTimelineTaskPresentation(item, { currentWeek: item.pregnancy_week });
    assert.equal(presentation.timingLabel, "Alleen als je zorgverlener dit voorstelt");
    assert.equal(presentation.priority, null);
  }
  const focus = selectFocusItems(items, 20, items.length);
  assert.ok(focus.every((item) => !conditionalTaskIds.has(item.id)));
});

test("tip rotation reaches the whole pool", () => {
  const seen = new Set<string>();
  for (let day = 0; day < tipsSeed.items.length * 2; day++) {
    const tip = selectTipOfDay(tipsSeed.items, addDays("2026-01-01", day));
    assert.ok(tip);
    seen.add(tip.id);
  }
  const pool = tipsSeed.items.filter(
    (item) =>
      ["general_tips", "freebies_discounts", "birth_plan"].includes(item.app_module) &&
      item.resource_type !== "korting" &&
      item.resource_type !== "link"
  );
  assert.deepEqual([...seen].sort(), pool.map((item) => item.id).sort());
});

test("every copy override id exists in the seed", () => {
  for (const [copy, seed] of [
    [timelineCopy, timelineSeed.items],
    [tipCopy, tipsSeed.items],
    [purchaseCopy, [...purchasesSeed.items, ...purchasesSeed.timeline_items]]
  ] as const) {
    const ids = new Set<string>(seed.map((item) => item.id));
    assert.deepEqual(Object.keys(copy).filter((id) => !ids.has(id)), []);
  }
});
