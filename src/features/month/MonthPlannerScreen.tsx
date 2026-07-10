import { useEffect, useMemo, useState } from "react";
import { CalendarRange } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  getProfileProgress,
  getTimelineCompletedItems,
  getTimelineMonthPlan,
  setTimelineItemCompleted,
  type TimelineItemView,
  type TimelineMonthGroup
} from "@/db/repositories";
import { CompletedTimelinePanel } from "@/features/timeline/CompletedTimelinePanel";
import { TimelineTaskList } from "@/features/timeline/TimelineTaskList";
import type { PregnancyProgress } from "@/lib/pregnancyDates";

export function MonthPlannerScreen() {
  const [months, setMonths] = useState<TimelineMonthGroup[]>([]);
  const [completedItems, setCompletedItems] = useState<TimelineItemView[]>([]);
  const [profile, setProfile] = useState<PregnancyProgress | null>(null);

  async function loadPlanner() {
    const [monthPlan, completedTimelineItems, progress] = await Promise.all([
      getTimelineMonthPlan(),
      getTimelineCompletedItems(8),
      getProfileProgress()
    ]);
    setMonths(monthPlan);
    setCompletedItems(completedTimelineItems);
    setProfile(progress);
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
        <Badge>Maandplanner</Badge>
        <h1 className="text-2xl font-semibold tracking-normal">Maand</h1>
        <p className="text-sm text-muted-foreground">Overzicht van de workbooktaken per zwangerschapsmaand.</p>
      </header>

      <div className="motion-list space-y-3">
        {months.map((month) => {
          const percentage = month.total === 0 ? 0 : Math.round((month.completed / month.total) * 100);
          const isActive = month.month === activeMonth;

          return (
            <Card key={month.month} className={isActive ? "border-primary" : undefined}>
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
                  items={month.items.filter((item) => !item.completed).slice(0, isActive ? 6 : 3)}
                  onToggle={toggleTask}
                  currentWeek={profile?.current_week}
                  emptyText="Alles in deze maand is afgevinkt."
                  variant="embedded"
                />
              </CardContent>
            </Card>
          );
        })}
      </div>

      <CompletedTimelinePanel
        items={completedItems}
        onToggle={toggleTask}
        currentWeek={profile?.current_week}
      />
    </section>
  );
}
