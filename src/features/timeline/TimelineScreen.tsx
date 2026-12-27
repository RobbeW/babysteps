import { RepositorySection } from "@/components/RepositorySection";
import { useRepositoryRefresh } from "@/db/useRepositoryRefresh";
import { useCallback, useState } from "react";
import { BackLink } from "@/app/shell/BackLink";
import {
  getProfileProgress,
  getTimelineItems,
  setTimelineItemCompleted,
  type TimelineItemView
} from "@/db/repositories";
import { TimelineTaskList } from "@/features/timeline/TimelineTaskList";
import { planningWeek, type PregnancyProgress } from "@/lib/pregnancyDates";

async function readItems() {
  const [timelineItems, progress] = await Promise.all([getTimelineItems(), getProfileProgress()]);
  return { timelineItems, progress };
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

  return (
    <RepositorySection source={source} title="Alle taken">
      <header className="space-y-1">
        <BackLink to="/planner" label="Planner" />
        <h1 className="text-2xl font-semibold tracking-normal">Alle taken</h1>
        <p className="text-sm tabular-nums">{count === 1 ? "1 taak" : `${count} taken`}</p>
      </header>
      <TimelineTaskList
        items={visibleItems}
        onToggle={toggleItem}
        currentWeek={planningWeek(profile)}
        showCompleted
        emptyText="Er zijn geen taken."
      />
    </RepositorySection>
  );
}
