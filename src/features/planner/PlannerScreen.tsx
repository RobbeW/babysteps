import { RepositorySection } from "@/components/RepositorySection";
import { useRepositoryRefresh } from "@/db/useRepositoryRefresh";
import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getProfileProgress,
  getTimelineBirthItems,
  getTimelineEarlierOpenItems,
  getTimelineCompletedItems,
  getTimelineFocusItems,
  getTimelineMonthPlan,
  getTimelineUpcomingItems,
  setTimelineItemCompleted,
  type TimelineItemView,
  type TimelineMonthGroup
} from "@/db/repositories";
import { CompletedTimelinePanel } from "@/features/timeline/CompletedTimelinePanel";
import { MonthList } from "@/features/month/MonthCard";
import { TimelineTaskList } from "@/features/timeline/TimelineTaskList";
import { isBirthPhase, planningWeek, pregnancyProgressLabel, type PregnancyProgress } from "@/lib/pregnancyDates";

async function readPlanner() {
  const nextProfile = await getProfileProgress();
  const currentWeek = planningWeek(nextProfile);
  const birthPhase = isBirthPhase(nextProfile);
  const [currentItems, futureItems, completedTimelineItems, monthPlan] = await Promise.all([
    birthPhase ? getTimelineBirthItems() : currentWeek === null ? [] : getTimelineFocusItems(currentWeek, 8),
    birthPhase ? getTimelineEarlierOpenItems() : currentWeek === null ? [] : getTimelineUpcomingItems(currentWeek, 6, 12),
    getTimelineCompletedItems(8),
    getTimelineMonthPlan()
  ]);
  return { nextProfile, currentItems, futureItems, completedTimelineItems, monthPlan };
}

export function PlannerScreen() {
  const [profile, setProfile] = useState<PregnancyProgress | null>(null);
  const [focusItems, setFocusItems] = useState<TimelineItemView[]>([]);
  const [upcomingItems, setUpcomingItems] = useState<TimelineItemView[]>([]);
  const [completedItems, setCompletedItems] = useState<TimelineItemView[]>([]);
  const [months, setMonths] = useState<TimelineMonthGroup[]>([]);

  const applyPlanner = useCallback((data: Awaited<ReturnType<typeof readPlanner>>) => {
    setProfile(data.nextProfile);
    setFocusItems(data.currentItems);
    setUpcomingItems(data.futureItems);
    setCompletedItems(data.completedTimelineItems);
    setMonths(data.monthPlan);
  }, []);
  const source = useRepositoryRefresh(readPlanner, applyPlanner);

  async function toggleTask(itemId: string, completed: boolean) {
    await source.save(() => setTimelineItemCompleted(itemId, completed));
  }

  const currentWeek = planningWeek(profile);
  const birthPhase = isBirthPhase(profile);
  const monthList = <MonthList months={months} onToggle={toggleTask} currentWeek={currentWeek} />;

  return (
    <RepositorySection source={source} title="Planner">
      <header className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-normal">
            {currentWeek !== null ? `Week ${currentWeek}` : birthPhase && profile?.birth_date ? "Na de geboorte" : "Je planning"}
          </h1>
          <Button asChild variant="outline" className="min-h-11">
            <Link to="/tijdlijn">Alle taken</Link>
          </Button>
        </div>
        <p className="text-sm text-foreground">
          {profile ? pregnancyProgressLabel(profile) : "Nu, komende weken en maandplanning."}
        </p>
      </header>

      {currentWeek === null && !birthPhase ? monthList : (
        <Tabs defaultValue="week" className="space-y-3">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="week">Nu</TabsTrigger>
            <TabsTrigger value="next">{birthPhase ? "Nog open" : "Binnenkort"}</TabsTrigger>
            <TabsTrigger value="month">Maand</TabsTrigger>
          </TabsList>

          <TabsContent value="week" className="space-y-3">
            <TimelineTaskList
              items={focusItems}
              onToggle={toggleTask}
              currentWeek={currentWeek}
              groupByWeek={!birthPhase}
              emptyText={birthPhase ? "Er zijn geen open taken rond de geboorte." : "Er zijn nu geen open taken voor deze week."}
            />
          </TabsContent>

          <TabsContent value="next" className="space-y-3">
            <TimelineTaskList
              items={upcomingItems}
              onToggle={toggleTask}
              currentWeek={currentWeek}
              emptyText={birthPhase ? "Er zijn geen eerdere taken meer open." : "Er zijn geen taken voor de komende weken."}
            />
          </TabsContent>

          <TabsContent value="month">{monthList}</TabsContent>
        </Tabs>
      )}

      <CompletedTimelinePanel
        items={completedItems}
        onToggle={toggleTask}
        currentWeek={currentWeek}
      />
    </RepositorySection>
  );
}
