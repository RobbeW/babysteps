import { RepositorySection } from "@/components/RepositorySection";
import { useRepositoryRefresh } from "@/db/useRepositoryRefresh";
import { useCallback, useState } from "react";
import { BackLink } from "@/app/shell/BackLink";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
  getProfileProgress,
  getTimelineItems,
  isBirthTask,
  setTimelineItemCompleted,
  type TimelineItemView
} from "@/db/repositories";
import { TimelineTaskList } from "@/features/timeline/TimelineTaskList";
import { isBirthPhase, planningWeek, type PregnancyProgress } from "@/lib/pregnancyDates";

async function readItems() {
  const [timelineItems, progress] = await Promise.all([getTimelineItems(), getProfileProgress()]);
  return { timelineItems, progress };
}

type TaskGroup = { key: string; title: string; items: TimelineItemView[] };

function groupByMonth(items: TimelineItemView[]): TaskGroup[] {
  const undated: TaskGroup = { key: "undated", title: "Zonder vaste week", items: [] };
  const birth: TaskGroup = { key: "birth", title: "Rond de geboorte", items: [] };
  const months = new Map<number, TimelineItemView[]>();

  for (const item of items) {
    if (isBirthTask(item)) birth.items.push(item);
    else if (item.pregnancy_month === null) undated.items.push(item);
    else months.set(item.pregnancy_month, [...(months.get(item.pregnancy_month) ?? []), item]);
  }

  const monthGroups = [...months.entries()]
    .sort(([a], [b]) => a - b)
    .map(([month, monthItems]) => ({ key: `month-${month}`, title: `Maand ${month}`, items: monthItems }));

  return [undated, ...monthGroups, birth].filter((group) => group.items.length > 0);
}

function currentGroupKey(groups: TaskGroup[], profile: PregnancyProgress | null): string | undefined {
  const week = planningWeek(profile);
  if (isBirthPhase(profile)) return "birth";
  if (week === null) return groups[0]?.key;
  return groups.find((group) => group.key.startsWith("month-") && group.items.some((item) => (item.pregnancy_week ?? 0) >= week))?.key
    ?? "birth";
}

export function TimelineScreen() {
  const [items, setItems] = useState<TimelineItemView[]>([]);
  const [profile, setProfile] = useState<PregnancyProgress | null>(null);

  const applyItems = useCallback((data: Awaited<ReturnType<typeof readItems>>) => {
    setItems(data.timelineItems);
    setProfile(data.progress);
  }, []);
  const source = useRepositoryRefresh(readItems, applyItems);

  async function toggleItem(itemId: string, completed: boolean) {
    await source.save(() => setTimelineItemCompleted(itemId, completed));
  }

  const visibleItems = items.filter((item) => !item.hidden);
  const count = visibleItems.length;
  const groups = groupByMonth(visibleItems);
  const currentGroup = currentGroupKey(groups, profile);

  return (
    <RepositorySection source={source} title="Alle taken">
      <header className="space-y-1">
        <BackLink to="/planner" label="Planner" />
        <h1 className="text-2xl font-semibold tracking-normal">Alle taken</h1>
        <p className="text-sm tabular-nums">{count === 1 ? "1 taak" : `${count} taken`}</p>
      </header>
      {count === 0 && <p>Er zijn geen taken.</p>}
      {source.hasData && (
        <Accordion type="multiple" defaultValue={currentGroup ? [currentGroup] : []} className="space-y-3">
          {groups.map((group) => (
            <AccordionItem key={group.key} value={group.key} className="rounded-md border bg-card px-3">
              <AccordionTrigger className="gap-2">
                <span className="min-w-0">
                  {group.title} · {group.items.filter((item) => item.completed).length} van {group.items.length} klaar
                </span>
              </AccordionTrigger>
              <AccordionContent>
                <TimelineTaskList
                  items={group.items}
                  onToggle={toggleItem}
                  currentWeek={planningWeek(profile)}
                  showCompleted
                  emptyText="Er zijn geen taken."
                  variant="embedded"
                />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </RepositorySection>
  );
}
