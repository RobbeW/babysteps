import { RepositorySection } from "@/components/RepositorySection";
import { useRepositoryRefresh } from "@/db/useRepositoryRefresh";
import { useCallback, useState } from "react";
import { MonthList } from "@/features/month/MonthCard";
import {
  getProfileProgress,
  getTimelineCompletedItems,
  getTimelineMonthPlan,
  setTimelineItemCompleted,
  type TimelineItemView,
  type TimelineMonthGroup
} from "@/db/repositories";
import { CompletedTimelinePanel } from "@/features/timeline/CompletedTimelinePanel";
import { planningWeek, type PregnancyProgress } from "@/lib/pregnancyDates";

async function readPlanner() {
  const [monthPlan, completedTimelineItems, progress] = await Promise.all([
    getTimelineMonthPlan(),
    getTimelineCompletedItems(8),
    getProfileProgress()
  ]);
  return { monthPlan, completedTimelineItems, progress };
}

export function MonthPlannerScreen() {
  const [months, setMonths] = useState<TimelineMonthGroup[]>([]);
  const [completedItems, setCompletedItems] = useState<TimelineItemView[]>([]);
  const [profile, setProfile] = useState<PregnancyProgress | null>(null);

  const applyPlanner = useCallback((data: Awaited<ReturnType<typeof readPlanner>>) => {
    setMonths(data.monthPlan);
    setCompletedItems(data.completedTimelineItems);
    setProfile(data.progress);
  }, []);
  const source = useRepositoryRefresh(readPlanner, applyPlanner);

  async function toggleTask(itemId: string, completed: boolean) {
    await source.save(() => setTimelineItemCompleted(itemId, completed));
  }

  const currentWeek = planningWeek(profile);

  return (
    <RepositorySection source={source} title="Maand">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-normal">Taken per zwangerschapsmaand</h1>
      </header>

      <MonthList months={months} onToggle={toggleTask} currentWeek={currentWeek} />

      <CompletedTimelinePanel
        items={completedItems}
        onToggle={toggleTask}
        currentWeek={currentWeek}
      />
    </RepositorySection>
  );
}
