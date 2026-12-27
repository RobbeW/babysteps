import { RepositorySection } from "@/components/RepositorySection";
import { useRepositoryRefresh } from "@/db/useRepositoryRefresh";
import { useCallback, useState } from "react";
import { BookOpen, CalendarDays, Settings, Shuffle, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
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
import { formatLocalDate, planningWeek, pregnancyProgressLabel, todayIsoDate, type PregnancyProgress } from "@/lib/pregnancyDates";

type TodayDashboard = {
  profile: PregnancyProgress | null;
  timeline: TimelineProgress;
  focusItems: TimelineItemView[];
  completedItems: TimelineItemView[];
  tipOfDay: TipItemView | null;
};

async function readDashboard() {
  const profile = await getProfileProgress();
  const currentWeek = planningWeek(profile);
  const [timeline, focusItems, completedItems, tipOfDay] = await Promise.all([
    getTimelineProgress({ currentWeek }),
    currentWeek === null ? [] : getTimelineFocusItems(currentWeek, 12),
    getTimelineCompletedItems(4),
    currentWeek === null ? null : getTipOfDay(todayIsoDate())
  ]);
  return { profile, timeline, focusItems, completedItems, tipOfDay };
}

export function TodayScreen() {
  const [dashboard, setDashboard] = useState<TodayDashboard | null>(null);
  const [focusTaskIndex, setFocusTaskIndex] = useState(0);

  const applyDashboard = useCallback((data: TodayDashboard) => {
    setDashboard(data);
    setFocusTaskIndex((currentIndex) => {
      if (data.focusItems.length === 0) {
        return 0;
      }

      return Math.min(currentIndex, data.focusItems.length - 1);
    });
  }, []);
  const source = useRepositoryRefresh(readDashboard, applyDashboard);

  async function toggleTask(itemId: string, completed: boolean) {
    await source.save(() => setTimelineItemCompleted(itemId, completed));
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

  const profile = dashboard?.profile;
  const currentWeek = planningWeek(profile);
  const isOutsidePlanning = !!profile && currentWeek === null;
  const isBirthPlanQuestion = dashboard?.tipOfDay?.app_module === "birth_plan";
  const focusItems = dashboard?.focusItems ?? [];
  const activeFocusItem = focusItems[focusTaskIndex] ?? focusItems[0] ?? null;

  return (
    <RepositorySection source={source} title="Vandaag">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl font-semibold tracking-normal">{isOutsidePlanning ? "Je planning" : "Vandaag"}</h1>
          {profile && isOutsidePlanning && <p className="text-sm">{pregnancyProgressLabel(profile)}</p>}
        </div>
        <Button asChild variant="ghost" size="icon" aria-label="Instellingen">
          <Link to="/instellingen">
            <Settings className="h-5 w-5" aria-hidden="true" />
          </Link>
        </Button>
      </header>

      {profile && !isOutsidePlanning ? <PregnancyMilestone progress={profile} /> : null}

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Je taken</CardTitle>
          {profile && !isOutsidePlanning && (
            <CardDescription>Uitgerekend op {formatLocalDate(profile.due_date)}</CardDescription>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          <Progress aria-label="Afgevinkte taken" value={dashboard?.timeline.completion_percentage ?? 0} />
          <div className="motion-list grid grid-cols-2 gap-2 text-center text-sm">
            <Metric value={dashboard?.timeline.open ?? "..."} label="open" />
            <Metric value={dashboard?.timeline.completed ?? "..."} label="klaar" />
          </div>
        </CardContent>
      </Card>

      {currentWeek !== null ? (
        <>
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-semibold leading-tight">Een taak voor nu</h2>
              {focusItems.length > 0 ? (
                <span className="shrink-0 text-sm">
                  {Math.min(focusTaskIndex + 1, focusItems.length)} van {focusItems.length}
                </span>
              ) : null}
            </div>
            <TimelineTaskList
              items={activeFocusItem ? [activeFocusItem] : []}
              onToggle={toggleTask}
              currentWeek={currentWeek}
              emptyText="Er zijn nu geen open taken voor deze week."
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

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
                <CardTitle>{isBirthPlanQuestion ? "Vraag voor je geboorteplan" : "Tip van de dag"}</CardTitle>
              </div>
              {!isBirthPlanQuestion && dashboard?.tipOfDay?.group_title && (
                <CardDescription>{formatTipGroupTitle(dashboard.tipOfDay.group_title)}</CardDescription>
              )}
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-6">
                {dashboard?.tipOfDay?.title ? formatWorkbookSentence(dashboard.tipOfDay.title) : "Vandaag is er geen tip."}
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
        </>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          <Button asChild variant="outline" className="w-full">
            <Link to="/tijdlijn">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Bekijk alle taken
            </Link>
          </Button>
          <Button asChild variant="ghost" className="w-full">
            <Link to="/tips">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Alle tips
            </Link>
          </Button>
        </div>
      )}

      <CompletedTimelinePanel
        items={dashboard?.completedItems ?? []}
        onToggle={toggleTask}
        currentWeek={currentWeek}
      />
    </RepositorySection>
  );
}

function Metric({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-md bg-muted p-3">
      <div className="font-semibold">{value}</div>
      <div className="text-xs text-foreground">{label}</div>
    </div>
  );
}
