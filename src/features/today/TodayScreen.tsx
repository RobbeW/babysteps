import { useEffect, useState } from "react";
import { BookOpen, CalendarDays, Settings, Shuffle, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  getProfileProgress,
  getTimelineCompletedItems,
  getTimelineFocusItems,
  getTimelineProgress,
  getTipOfDay,
  setTimelineItemCompleted,
  type TimelineItemView,
  type TimelineProgress,
  type TipItemView
} from "@/db/repositories";
import { CompletedTimelinePanel } from "@/features/timeline/CompletedTimelinePanel";
import { TimelineTaskList } from "@/features/timeline/TimelineTaskList";
import { formatTipGroupTitle, formatWorkbookSentence } from "@/features/timeline/timelineTaskPresentation";
import { PregnancyMilestone } from "@/components/pregnancy/PregnancyMilestone";
import { pregnancyProgressLabel, todayIsoDate, type PregnancyProgress } from "@/lib/pregnancyDates";

type TodayDashboard = {
  profile: PregnancyProgress | null;
  timeline: TimelineProgress;
  focusItems: TimelineItemView[];
  completedItems: TimelineItemView[];
  tipOfDay: TipItemView | null;
};

export function TodayScreen() {
  const [dashboard, setDashboard] = useState<TodayDashboard | null>(null);
  const [focusTaskIndex, setFocusTaskIndex] = useState(0);

  async function loadDashboard() {
    const profile = await getProfileProgress();
    const currentWeek = profile?.current_week ?? 0;
    const [timeline, focusItems, completedItems, tipOfDay] = await Promise.all([
      getTimelineProgress({ currentWeek }),
      getTimelineFocusItems(currentWeek, 12),
      getTimelineCompletedItems(4),
      getTipOfDay(todayIsoDate())
    ]);

    setDashboard({
      profile,
      timeline,
      focusItems,
      completedItems,
      tipOfDay
    });
    setFocusTaskIndex((currentIndex) => {
      if (focusItems.length === 0) {
        return 0;
      }

      return Math.min(currentIndex, focusItems.length - 1);
    });
  }

  async function toggleTask(itemId: string, completed: boolean) {
    await setTimelineItemCompleted(itemId, completed);
    await loadDashboard();
  }

  function showAnotherFocusTask() {
    setFocusTaskIndex((currentIndex) => {
      const itemCount = dashboard?.focusItems.length ?? 0;

      if (itemCount <= 1) {
        return 0;
      }

      return (currentIndex + 1) % itemCount;
    });
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  const profile = dashboard?.profile;
  const focusItems = dashboard?.focusItems ?? [];
  const activeFocusItem = focusItems[focusTaskIndex] ?? focusItems[0] ?? null;

  return (
    <section className="motion-stagger space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <Badge>Vandaag</Badge>
          <h1 className="text-2xl font-semibold tracking-normal">
            {profile ? `Week ${profile.current_week}` : "babysteps"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {profile ? `${pregnancyProgressLabel(profile)} zwanger` : "Je persoonlijke voorbereiding."}
          </p>
        </div>
        <Button asChild variant="ghost" size="icon" aria-label="Instellingen">
          <Link to="/instellingen">
            <Settings className="h-5 w-5" aria-hidden="true" />
          </Link>
        </Button>
      </header>

      {profile ? <PregnancyMilestone progress={profile} /> : null}

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Voortgang</CardTitle>
          <CardDescription>
            {profile ? `Uitgerekend op ${profile.due_date}` : "Gebaseerd op je lokale profiel."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Progress className="progress-lively" value={dashboard?.timeline.completion_percentage ?? 0} />
          <div className="motion-list grid grid-cols-2 gap-2 text-center text-sm">
            <Metric value={dashboard?.timeline.open ?? "..."} label="open" />
            <Metric value={dashboard?.timeline.completed ?? "..."} label="klaar" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
            <CardTitle>Tip van de dag</CardTitle>
          </div>
          <CardDescription>
            {dashboard?.tipOfDay?.group_title ? formatTipGroupTitle(dashboard.tipOfDay.group_title) : "Uit je eigen workbook"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-6">
            {dashboard?.tipOfDay?.title ? formatWorkbookSentence(dashboard.tipOfDay.title) : "Tips worden geladen..."}
          </p>
          {dashboard?.tipOfDay?.body ? (
            <p className="mt-2 text-sm text-muted-foreground">{formatWorkbookSentence(dashboard.tipOfDay.body)}</p>
          ) : null}
          <Button asChild variant="ghost" size="sm" className="mt-3 px-2">
            <Link to="/tips">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Alle tips
            </Link>
          </Button>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-md border bg-card px-3 py-2 text-sm">
          <span className="font-medium text-foreground">Een taak voor nu</span>
          {focusItems.length > 0 ? (
            <Badge variant="secondary">
              {Math.min(focusTaskIndex + 1, focusItems.length)} van {focusItems.length}
            </Badge>
          ) : null}
        </div>
        <TimelineTaskList
          items={activeFocusItem ? [activeFocusItem] : []}
          onToggle={toggleTask}
          currentWeek={profile?.current_week}
          emptyText="Geen open aandachtspunten voor nu."
        />
        <div className="grid gap-2 sm:grid-cols-2">
          {focusItems.length > 1 ? (
            <Button type="button" variant="outline" className="w-full" onClick={showAnotherFocusTask}>
              <Shuffle className="h-4 w-4" aria-hidden="true" />
              Andere taak tonen
            </Button>
          ) : null}
          <Button asChild variant="ghost" className="w-full">
            <Link to="/planner">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Naar planner
            </Link>
          </Button>
        </div>
      </section>

      <CompletedTimelinePanel
        items={dashboard?.completedItems ?? []}
        onToggle={toggleTask}
        currentWeek={profile?.current_week}
      />
    </section>
  );
}

function Metric({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-md bg-muted p-3">
      <div className="font-semibold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}
