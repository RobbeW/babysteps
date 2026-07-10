import { useEffect, useMemo, useState } from "react";
import { CalendarRange } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getProfileProgress,
  getTimelineCompletedItems,
  getTimelineFocusItems,
  getTimelineMonthPlan,
  getTimelineUpcomingItems,
  setTimelineItemCompleted,
  type TimelineItemView,
  type TimelineMonthGroup
} from "@/db/repositories";
import { CompletedTimelinePanel } from "@/features/timeline/CompletedTimelinePanel";
import { TimelineTaskList } from "@/features/timeline/TimelineTaskList";
import { pregnancyProgressLabel, type PregnancyProgress } from "@/lib/pregnancyDates";

export function PlannerScreen() {
  const [profile, setProfile] = useState<PregnancyProgress | null>(null);
  const [focusItems, setFocusItems] = useState<TimelineItemView[]>([]);
  const [upcomingItems, setUpcomingItems] = useState<TimelineItemView[]>([]);
  const [completedItems, setCompletedItems] = useState<TimelineItemView[]>([]);
  const [months, setMonths] = useState<TimelineMonthGroup[]>([]);

  async function loadPlanner() {
    const nextProfile = await getProfileProgress();
    const currentWeek = nextProfile?.current_week ?? 0;
    const [currentItems, futureItems, completedTimelineItems, monthPlan] = await Promise.all([
      getTimelineFocusItems(currentWeek, 8),
      getTimelineUpcomingItems(currentWeek, 6, 12),
      getTimelineCompletedItems(8),
      getTimelineMonthPlan()
    ]);

    setProfile(nextProfile);
    setFocusItems(currentItems);
    setUpcomingItems(futureItems);
    setCompletedItems(completedTimelineItems);
    setMonths(monthPlan);
  }

  async function toggleTask(itemId: string, completed: boolean) {
    await setTimelineItemCompleted(itemId, completed);
    await loadPlanner();
  }

  useEffect(() => {
    void loadPlanner();
  }, []);

  const activeMonth = useMemo(() => {
    if (!profile) {
      return null;
    }

    return (
      months.find((month) => month.weeks.some((week) => week >= profile.current_week))?.month ??
      months[months.length - 1]?.month ??
      null
    );
  }, [months, profile]);

  return (
    <section className="motion-stagger space-y-4">
      <header className="space-y-1">
        <Badge>Planner</Badge>
        <h1 className="text-2xl font-semibold tracking-normal">
          {profile ? `Week ${profile.current_week}` : "Planning"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {profile ? pregnancyProgressLabel(profile) : "Nu, komende weken en maandplanning."}
        </p>
      </header>

      <Tabs defaultValue="week" className="space-y-3">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="week">Nu</TabsTrigger>
          <TabsTrigger value="next">Komend</TabsTrigger>
          <TabsTrigger value="month">Maand</TabsTrigger>
        </TabsList>

        <TabsContent value="week" className="space-y-3">
          <TimelineTaskList
            items={focusItems}
            onToggle={toggleTask}
            currentWeek={profile?.current_week}
            emptyText="Geen open aandachtspunten voor nu."
          />
        </TabsContent>

        <TabsContent value="next" className="space-y-3">
          <TimelineTaskList
            items={upcomingItems}
            onToggle={toggleTask}
            currentWeek={profile?.current_week}
            emptyText="Geen komende taken gevonden."
          />
        </TabsContent>

        <TabsContent value="month" className="motion-list space-y-3">
          {months.map((month) => (
            <MonthCard
              key={month.month}
              month={month}
              isActive={month.month === activeMonth}
              onToggle={toggleTask}
              currentWeek={profile?.current_week}
            />
          ))}
        </TabsContent>
      </Tabs>

      <CompletedTimelinePanel
        items={completedItems}
        onToggle={toggleTask}
        currentWeek={profile?.current_week}
      />
    </section>
  );
}

function MonthCard({
  month,
  isActive,
  onToggle,
  currentWeek
}: {
  month: TimelineMonthGroup;
  isActive: boolean;
  onToggle: (itemId: string, completed: boolean) => Promise<void>;
  currentWeek?: number | null;
}) {
  const percentage = month.total === 0 ? 0 : Math.round((month.completed / month.total) * 100);
  const openItems = month.items.filter((item) => !item.completed);
  const previewItems = openItems.slice(0, isActive ? 6 : 3);

  return (
    <Card className={isActive ? "border-primary" : undefined}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>{month.title}</CardTitle>
            <CardDescription>
              weken {month.weeks[0] ?? "-"} tot {month.weeks[month.weeks.length - 1] ?? "-"}
            </CardDescription>
          </div>
          <CalendarRange className="h-5 w-5 text-primary" aria-hidden="true" />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Progress value={percentage} />
        <div className="flex flex-wrap gap-2">
          <Badge variant={isActive ? "default" : "outline"}>{month.total} taken</Badge>
          <Badge variant="secondary">{month.completed} klaar</Badge>
        </div>
        <TimelineTaskList
          items={previewItems}
          onToggle={onToggle}
          currentWeek={currentWeek}
          emptyText="Alles in deze maand is afgevinkt."
          variant="embedded"
        />
      </CardContent>
    </Card>
  );
}
