import { CheckCircle2, ChevronDown, Flag, Lightbulb } from "lucide-react";
import { Link } from "react-router-dom";
import { Checkbox } from "@/components/ui/checkbox";
import { getTipGroups, type TimelineItemView } from "@/db/repositories";
import { cn } from "@/lib/utils";
import { getRelatedTipNumber, getTimelineTaskPresentation } from "@/features/timeline/timelineTaskPresentation";

type TimelineTaskListProps = {
  items: TimelineItemView[];
  onToggle: (itemId: string, completed: boolean) => Promise<void>;
  emptyText: string;
  currentWeek?: number | null;
  showCompleted?: boolean;
  variant?: "cards" | "embedded";
};

const tipGroupsByNumber = new Map(getTipGroups().map((group) => [group.group_nr, group]));
const priorityLabels: Record<NonNullable<TimelineItemView["priority"]>, string> = {
  hoog: "Hoge prioriteit",
  middel: "Normale prioriteit",
  laag: "Lage prioriteit"
};

export function TimelineTaskList({
  items,
  onToggle,
  emptyText,
  currentWeek = null,
  showCompleted = false,
  variant = "cards"
}: TimelineTaskListProps) {
  const visibleItems = showCompleted ? items : items.filter((item) => !item.completed);

  if (visibleItems.length === 0) {
    return (
      <div className="rounded-md border bg-card p-4 text-sm text-muted-foreground">
        <CheckCircle2 className="mb-2 h-5 w-5 text-success" aria-hidden="true" />
        {emptyText}
      </div>
    );
  }

  return (
    <div className={cn("motion-list", variant === "embedded" ? "space-y-2" : "space-y-3")}>
      {visibleItems.map((item) => (
        <TimelineTaskCard key={item.id} item={item} onToggle={onToggle} currentWeek={currentWeek} variant={variant} />
      ))}
    </div>
  );
}

function TimelineTaskCard({
  item,
  onToggle,
  currentWeek,
  variant
}: {
  item: TimelineItemView;
  onToggle: TimelineTaskListProps["onToggle"];
  currentWeek: number | null;
  variant: TimelineTaskListProps["variant"];
}) {
  const relatedTipNumber = getRelatedTipNumber(item.title);
  const relatedGroup = relatedTipNumber ? tipGroupsByNumber.get(relatedTipNumber) : null;
  const presentation = getTimelineTaskPresentation(item, { currentWeek, relatedTipTitle: relatedGroup?.title });
  const checkboxId = `${item.id}-checkbox`;
  const hasCategory = item.category !== "algemeen";

  async function toggle(checked: boolean) {
    const active = document.activeElement;
    if (active?.id !== checkboxId || !active.matches(":focus-visible")) {
      return onToggle(item.id, checked);
    }

    // Keep the neighbours from before the refresh, even if a new task fills the last slot.
    const list = active.closest("article")?.parentElement;
    const neighbours = Array.from(list?.querySelectorAll<HTMLElement>('[role="checkbox"]') ?? []);
    const index = neighbours.indexOf(active as HTMLElement);
    const page = active.closest("main");
    const heading = page?.querySelector("h1");
    await onToggle(item.id, checked);
    requestAnimationFrame(() => {
      if (active.isConnected || !heading?.isConnected || document.activeElement !== document.body) return;
      const target = [neighbours[index + 1], neighbours[index - 1]].find((element) => element?.isConnected)
        ?? list?.querySelector<HTMLElement>('[role="checkbox"]')
        ?? heading;
      if (target === heading) heading.tabIndex = -1;
      target.focus();
    });
  }

  return (
    <article
      className={cn(
        "motion-task-card relative rounded-md border p-3 text-sm",
        variant === "embedded" ? "border-border/70 bg-background [&_.text-muted-foreground]:text-foreground" : "bg-card",
        item.completed && "is-complete bg-muted/40"
      )}
    >
      <div className="flex items-start gap-2">
        <Checkbox
          id={checkboxId}
          checked={item.completed}
          aria-label={presentation.title}
          onCheckedChange={(checked) => void toggle(checked === true)}
        />
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <div className={cn("font-medium leading-5 text-foreground", item.completed && "line-through")}>
            {presentation.title}
          </div>
          {!item.completed && (
            <>
              {presentation.note && <p className="mt-1 text-sm leading-5 text-muted-foreground">{presentation.note}</p>}
              <details className="group mt-1">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-sm text-xs text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                  <ChevronDown className="h-4 w-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
                  <span>{presentation.timingLabel}</span>
                  {presentation.priority === "hoog" && <Flag className="h-4 w-4 shrink-0 text-primary" aria-label="Hoge prioriteit" role="img" />}
                </summary>
                <div className="space-y-2 pb-1 pt-2 text-sm text-muted-foreground">
                  {(hasCategory || presentation.priority) && (
                    <p className="text-xs">
                      {[hasCategory ? presentation.categoryLabel : null, presentation.priority ? priorityLabels[presentation.priority] : null].filter(Boolean).join(" · ")}
                    </p>
                  )}
                  {item.category === "medisch" && <p>Plan of bevestig dit met je zorgverlener.</p>}
                  {relatedGroup && relatedGroup.item_ids.length > 0 && (
                    <Link
                      to={`/tips?groep=${relatedGroup.group_nr}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-sm text-foreground underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <Lightbulb className="h-4 w-4" aria-hidden="true" />
                      {presentation.tipTitle ?? relatedGroup.title}
                    </Link>
                  )}
                </div>
              </details>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
