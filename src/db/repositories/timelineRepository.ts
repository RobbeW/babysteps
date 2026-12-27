import { timelineCopy } from "@/data/copy";
import type { TimelineItem, TimelineState } from "@/data/schema";
import { db } from "@/db/database";
import { timelineSeed } from "@/db/repositories/seedRepository";

export type TimelineItemView = TimelineItem & {
  completed: boolean;
  completed_at: string | null;
  hidden: boolean;
  assigned_to: string | null;
  state_updated_at: string | null;
};

export type TimelineProgress = {
  total: number;
  completed: number;
  open: number;
  high_priority_open: number;
  completion_percentage: number;
  next_open_items: TimelineItemView[];
};

export type TimelineMonthGroup = {
  month: number;
  title: string;
  total: number;
  completed: number;
  high_priority_open: number;
  weeks: number[];
  items: TimelineItemView[];
};

const defaultFocusLimit = 8;
const birthWeek = 40;

// Only relevant when a care provider suggests it, so never pushed as a task for now.
export const conditionalTaskIds = new Set(["timeline-41-vruchtwaterpunctie-enkel-indien-nodig"]);

export function isBirthTask(item: TimelineItem): boolean {
  return item.pregnancy_week !== null && item.pregnancy_week >= birthWeek;
}

function defaultTimelineState(itemId: string): TimelineState {
  return {
    item_id: itemId,
    completed: false,
    completed_at: null,
    hidden: false,
    assigned_to: null,
    updated_at: new Date(0).toISOString()
  };
}

function mergeTimelineItem(item: TimelineItem, state?: TimelineState): TimelineItemView {
  const mergedState = state ?? defaultTimelineState(item.id);

  const copy = timelineCopy[item.id];

  return {
    ...item,
    title: copy?.title ?? item.title,
    info_note: copy?.note ?? item.info_note,
    completed: mergedState.completed,
    completed_at: mergedState.completed_at,
    hidden: mergedState.hidden,
    assigned_to: mergedState.assigned_to,
    state_updated_at: state?.updated_at ?? null
  };
}

function priorityRank(item: TimelineItemView): number {
  if (item.priority === "hoog") {
    return 0;
  }
  if (item.priority === "middel") {
    return 1;
  }
  if (item.priority === "laag") {
    return 2;
  }
  return 3;
}

function sortTimelineItems(items: TimelineItemView[]): TimelineItemView[] {
  return [...items].sort((a, b) => {
    const weekA = a.pregnancy_week ?? 999;
    const weekB = b.pregnancy_week ?? 999;
    return weekA - weekB || priorityRank(a) - priorityRank(b) || a.source_row - b.source_row;
  });
}

function sortFocusItems(items: TimelineItemView[], currentWeek: number): TimelineItemView[] {
  return [...items].sort((a, b) => {
    const weekA = a.pregnancy_week ?? 999;
    const weekB = b.pregnancy_week ?? 999;
    const aIsDue = weekA <= currentWeek;
    const bIsDue = weekB <= currentWeek;

    if (aIsDue !== bIsDue) {
      return aIsDue ? -1 : 1;
    }

    return priorityRank(a) - priorityRank(b) || Math.abs(weekA - currentWeek) - Math.abs(weekB - currentWeek) || a.source_row - b.source_row;
  });
}

function sortCompletedItems(items: TimelineItemView[]): TimelineItemView[] {
  return [...items].sort((a, b) => {
    const completedA = a.completed_at ?? a.state_updated_at ?? "";
    const completedB = b.completed_at ?? b.state_updated_at ?? "";
    return completedB.localeCompare(completedA) || b.source_row - a.source_row;
  });
}

export async function getTimelineItems(): Promise<TimelineItemView[]> {
  const states = await db.timeline_state.toArray();
  const stateById = new Map(states.map((state) => [state.item_id, state]));
  return timelineSeed.items.map((item) => mergeTimelineItem(item, stateById.get(item.id)));
}

export async function getTimelineItem(id: string): Promise<TimelineItemView | null> {
  const item = timelineSeed.items.find((seedItem) => seedItem.id === id);
  if (!item) {
    return null;
  }
  return mergeTimelineItem(item, await db.timeline_state.get(id));
}

export async function getTimelineProgress(options?: {
  currentWeek?: number | null;
  upcomingWeeks?: number;
}): Promise<TimelineProgress> {
  const items = await getTimelineItems();
  const visibleItems = items.filter((item) => !item.hidden);
  const completed = visibleItems.filter((item) => item.completed).length;
  const openItems = visibleItems.filter((item) => !item.completed);
  const highPriorityOpen = openItems.filter((item) => item.priority === "hoog").length;
  const upcomingWeeks = options?.upcomingWeeks ?? 4;
  const contextualOpenItems =
    options?.currentWeek === undefined || options.currentWeek === null
      ? openItems
      : openItems.filter(
          (item) =>
            item.pregnancy_week === null ||
            (item.pregnancy_week >= options.currentWeek! && item.pregnancy_week <= options.currentWeek! + upcomingWeeks)
        );

  return {
    total: visibleItems.length,
    completed,
    open: openItems.length,
    high_priority_open: highPriorityOpen,
    completion_percentage: visibleItems.length === 0 ? 0 : Math.round((completed / visibleItems.length) * 100),
    next_open_items: (contextualOpenItems.length > 0 ? contextualOpenItems : openItems).slice(0, 5)
  };
}

export async function getTimelineItemsForWeekRange(startWeek: number, endWeek: number): Promise<TimelineItemView[]> {
  const items = await getTimelineItems();
  return sortTimelineItems(
    items.filter(
      (item) =>
        !item.hidden &&
        !item.completed &&
        item.pregnancy_week !== null &&
        item.pregnancy_week >= startWeek &&
        item.pregnancy_week <= endWeek
    )
  );
}

export function selectFocusItems(allItems: TimelineItemView[], currentWeek: number, limit = defaultFocusLimit): TimelineItemView[] {
  const items = allItems.filter(
    (item) => !item.hidden && !item.completed && item.pregnancy_week !== null && !conditionalTaskIds.has(item.id)
  );
  // Birth tasks wait as long as anything else qualifies.
  const otherItems = items.filter((item) => !isBirthTask(item));
  const candidates = otherItems.length > 0 ? otherItems : items;
  const dueItems = candidates.filter((item) => item.pregnancy_week !== null && item.pregnancy_week <= currentWeek);
  const focusItems = dueItems.length > 0 ? dueItems : candidates;

  return sortFocusItems(focusItems, currentWeek).slice(0, limit);
}

export async function getTimelineFocusItems(currentWeek: number, limit = defaultFocusLimit): Promise<TimelineItemView[]> {
  return selectFocusItems(await getTimelineItems(), currentWeek, limit);
}

export async function getTimelineBirthItems(): Promise<TimelineItemView[]> {
  const items = await getTimelineItems();
  return sortTimelineItems(items.filter((item) => !item.hidden && !item.completed && isBirthTask(item)));
}

export async function getTimelineEarlierOpenItems(): Promise<TimelineItemView[]> {
  return getTimelineItemsForWeekRange(0, birthWeek - 1);
}

export async function getTimelineUpcomingItems(
  currentWeek: number,
  weekSpan = 4,
  limit = defaultFocusLimit
): Promise<TimelineItemView[]> {
  const items = (await getTimelineItems()).filter(
    (item) =>
      !item.hidden &&
      !item.completed &&
      item.pregnancy_week !== null &&
      item.pregnancy_week > currentWeek &&
      item.pregnancy_week <= currentWeek + weekSpan
  );

  if (items.length > 0) {
    return sortTimelineItems(items).slice(0, limit);
  }

  const fallbackItems = (await getTimelineItems()).filter(
    (item) => !item.hidden && !item.completed && item.pregnancy_week !== null && item.pregnancy_week > currentWeek
  );

  return sortTimelineItems(fallbackItems).slice(0, limit);
}

export async function getTimelineCompletedItems(limit = defaultFocusLimit): Promise<TimelineItemView[]> {
  const items = (await getTimelineItems()).filter((item) => !item.hidden && item.completed);
  return sortCompletedItems(items).slice(0, limit);
}

export async function getTimelineMonthPlan(): Promise<TimelineMonthGroup[]> {
  const items = (await getTimelineItems()).filter((item) => item.pregnancy_month !== null && !item.hidden);
  const monthMap = new Map<number, TimelineItemView[]>();

  for (const item of items) {
    const month = item.pregnancy_month;
    if (month === null) {
      continue;
    }
    monthMap.set(month, [...(monthMap.get(month) ?? []), item]);
  }

  return [...monthMap.entries()]
    .sort(([monthA], [monthB]) => monthA - monthB)
    .map(([month, monthItems]) => {
      const sortedItems = sortTimelineItems(monthItems);
      const weeks = [...new Set(sortedItems.map((item) => item.pregnancy_week).filter((week): week is number => week !== null))];
      return {
        month,
        title: `Maand ${month}`,
        total: sortedItems.length,
        completed: sortedItems.filter((item) => item.completed).length,
        high_priority_open: sortedItems.filter((item) => !item.completed && item.priority === "hoog").length,
        weeks,
        items: sortedItems
      };
    });
}

export async function setTimelineItemCompleted(itemId: string, completed: boolean) {
  const existing = await db.timeline_state.get(itemId);
  const now = new Date().toISOString();

  await db.timeline_state.put({
    item_id: itemId,
    completed,
    completed_at: completed ? existing?.completed_at ?? now : null,
    hidden: existing?.hidden ?? false,
    assigned_to: existing?.assigned_to ?? null,
    updated_at: now
  });
}

export async function setTimelineItemHidden(itemId: string, hidden: boolean) {
  const existing = await db.timeline_state.get(itemId);
  const now = new Date().toISOString();

  await db.timeline_state.put({
    item_id: itemId,
    completed: existing?.completed ?? false,
    completed_at: existing?.completed_at ?? null,
    hidden,
    assigned_to: existing?.assigned_to ?? null,
    updated_at: now
  });
}
