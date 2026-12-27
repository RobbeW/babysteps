import { RepositorySection } from "@/components/RepositorySection";
import { useRepositoryRefresh } from "@/db/useRepositoryRefresh";
import { useCallback, useRef, useState } from "react";
import { BookOpen, CalendarDays, Settings, Shuffle, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  getProfileProgress,
  getTimelineBirthItems,
  getTimelineCompletedItems,
  getTimelineFocusItems,
  getTimelineProgress,
  getTipOfDay,
  saveBirthDate,
  setTimelineItemCompleted,
  type TimelineItemView,
  type TimelineProgress,
  type TipItemView
} from "@/db/repositories";
import { CompletedTimelinePanel } from "@/features/timeline/CompletedTimelinePanel";
import { TimelineTaskList } from "@/features/timeline/TimelineTaskList";
import { formatTipGroupTitle, formatWorkbookSentence } from "@/features/timeline/timelineTaskPresentation";
import { BirthDateForm } from "@/components/pregnancy/BirthDateForm";
import { PregnancyMilestone } from "@/components/pregnancy/PregnancyMilestone";
import { canAddBirthDate, formatLocalDate, isBirthPhase, planningWeek, pregnancyProgressLabel, todayIsoDate, type PregnancyProgress } from "@/lib/pregnancyDates";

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
    isBirthPhase(profile) ? getTimelineBirthItems() : currentWeek === null ? [] : getTimelineFocusItems(currentWeek, 12),
    getTimelineCompletedItems(4),
    currentWeek === null ? null : getTipOfDay(todayIsoDate())
  ]);
  return { profile, timeline, focusItems, completedItems, tipOfDay };
}

export function TodayScreen() {
  const [dashboard, setDashboard] = useState<TodayDashboard | null>(null);
  const [focusTaskIndex, setFocusTaskIndex] = useState(0);

  // The task that was just checked stays in place until "Volgende taak".
  const [heldTask, setHeldTask] = useState<TimelineItemView | null>(null);
  const held = useRef<TimelineItemView | null>(null);
  const focusSection = useRef<HTMLElement>(null);

  const hold = useCallback((item: TimelineItemView | null) => {
    held.current = item;
    setHeldTask(item);
  }, []);

  const applyDashboard = useCallback((data: TodayDashboard) => {
    setDashboard(data);
    // An undone task is back in the list: show it at its own position again.
    const undone = held.current && !held.current.completed ? held.current.id : null;
    const undoneIndex = data.focusItems.findIndex((item) => item.id === undone);
    if (undoneIndex >= 0) hold(null);
    setFocusTaskIndex((currentIndex) => {
      if (undoneIndex >= 0) return undoneIndex;

      if (data.focusItems.length === 0) {
        return 0;
      }

      return Math.min(currentIndex, data.focusItems.length - 1);
    });
  }, [hold]);
  const source = useRepositoryRefresh(readDashboard, applyDashboard);

  async function toggleTask(itemId: string, completed: boolean) {
    const task = activeFocusItem?.id === itemId ? activeFocusItem : null;
    await source.save(async () => {
      await setTimelineItemCompleted(itemId, completed);
      // Hold before the refresh, so the next task never slides in underneath.
      if (task) hold({ ...task, completed });
    });
  }

  function focusTaskCheckbox() {
    requestAnimationFrame(() => focusSection.current?.querySelector<HTMLElement>('[role="checkbox"]')?.focus());
  }

  function showAnotherFocusTask() {
    hold(null);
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
  const birthPhase = isBirthPhase(profile);
  const tip = dashboard?.tipOfDay;
  const isBirthPlanQuestion = dashboard?.tipOfDay?.app_module === "birth_plan";
  const focusItems = dashboard?.focusItems ?? [];
  const activeFocusItem = heldTask ?? focusItems[focusTaskIndex] ?? focusItems[0] ?? null;
  const isChecked = !!heldTask?.completed;

  return (
    <RepositorySection source={source} title="Vandaag">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl font-semibold tracking-normal">{birthPhase && profile?.birth_date ? "Na de geboorte" : isOutsidePlanning ? "Je planning" : "Vandaag"}</h1>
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

      {currentWeek !== null || birthPhase ? (
      <section ref={focusSection} className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold leading-tight">Een taak voor nu</h2>
          {focusItems.length > 0 && !heldTask ? (
            <span className="shrink-0 text-sm">
              Suggestie {Math.min(focusTaskIndex + 1, focusItems.length)} van {focusItems.length}
            </span>
          ) : null}
        </div>
        <TimelineTaskList
          items={activeFocusItem ? [activeFocusItem] : []}
          onToggle={toggleTask}
          currentWeek={currentWeek}
          showCompleted={!!heldTask}
          emptyText={birthPhase ? "Er zijn geen open taken rond de geboorte." : "Er zijn nu geen open taken voor deze week."}
        />
        {isChecked && heldTask ? (
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" onClick={(event) => {
              if (event.detail === 0) focusTaskCheckbox();
              void toggleTask(heldTask.id, false);
            }}>
              Ongedaan maken
            </Button>
            <Button type="button" onClick={(event) => {
              hold(null);
              if (event.detail === 0) focusTaskCheckbox();
            }}>
              Volgende taak
            </Button>
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {focusItems.length > (heldTask ? 0 : 1) ? (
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
        )}
      </section>
      ) : null}

      {profile && canAddBirthDate(profile) && (
        <BirthDateForm dueDate={profile.due_date} onSave={(date) => source.save(async () => {
          await saveBirthDate(date);
          hold(null);
        })} />
      )}

      {currentWeek !== null ? (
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
            {tip && isBirthPlanQuestion && (
              <Button asChild variant="outline" size="sm" className="mr-2 mt-3">
                <Link to={`/lijsten?lijst=geboorteplan&vraag=${tip.id}`}>Beantwoord in je geboorteplan</Link>
              </Button>
            )}
            <Button asChild variant="ghost" size="sm" className="mt-3 px-2">
              <Link to="/tips">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Alle tips
              </Link>
            </Button>
          </CardContent>
        </Card>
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
