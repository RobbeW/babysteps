import { useId, useState } from "react";
import { CheckCircle2, ChevronDown, Flag, Lightbulb } from "lucide-react";
import { Link } from "react-router-dom";
import { Checkbox } from "@/components/ui/checkbox";
import { conditionalTaskIds, getTipGroups, type TimelineItemView } from "@/db/repositories";
import { cn } from "@/lib/utils";
import { getRelatedTipNumber, getTimelineTaskPresentation } from "@/features/timeline/timelineTaskPresentation";

type TimelineTaskListProps = {
  items: TimelineItemView[];
  onToggle: (itemId: string, completed: boolean) => Promise<void>;
  emptyText: string;
  currentWeek?: number | null;
  showCompleted?: boolean;
  groupByWeek?: boolean;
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
  groupByWeek = false,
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

  const flagged = visibleItems.filter((item) => item.priority === "hoog" && !conditionalTaskIds.has(item.id)).length;
  const showFlags = flagged > 0 && flagged < visibleItems.length;
  const spacing = variant === "embedded" ? "space-y-2" : "space-y-3";
  const card = (item: TimelineItemView, thisWeek = false) => (
    <TimelineTaskCard
      key={item.id}
      item={item}
      onToggle={onToggle}
      currentWeek={currentWeek}
      variant={variant}
      showFlag={showFlags}
      thisWeek={thisWeek}
    />
  );

  if (groupByWeek && currentWeek !== null) {
    const thisWeek = visibleItems.filter((item) => item.pregnancy_week === currentWeek);
    const earlier = visibleItems.filter((item) => item.pregnancy_week === null || item.pregnancy_week < currentWeek);
    // Only filled when nothing is due yet; their own timing line says when.
    const later = visibleItems.filter((item) => item.pregnancy_week !== null && item.pregnancy_week > currentWeek);
    return (
      <div className={cn("motion-list", spacing)} data-task-list>
        {thisWeek.length > 0 && (
          <section className={spacing}>
            <h2 className="text-sm font-semibold">Deze week</h2>
            {thisWeek.map((item) => card(item, true))}
          </section>
        )}
        {earlier.length > 0 && (
          <section className={spacing}>
            <h2 className="text-sm font-semibold">Nog open</h2>
            {earlier.map((item) => card(item))}
          </section>
        )}
        {later.map((item) => card(item))}
      </div>
    );
  }

  return (
    <div className={cn("motion-list", spacing)} data-task-list>
      {visibleItems.map((item) => card(item))}
    </div>
  );
}

function TimelineTaskCard({
  item,
  onToggle,
  currentWeek,
  variant,
  showFlag,
  thisWeek
}: {
  item: TimelineItemView;
  onToggle: TimelineTaskListProps["onToggle"];
  currentWeek: number | null;
  variant: TimelineTaskListProps["variant"];
  showFlag: boolean;
  thisWeek: boolean;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const relatedTipNumber = getRelatedTipNumber(item.title);
  const relatedGroup = relatedTipNumber ? tipGroupsByNumber.get(relatedTipNumber) : null;
  const presentation = getTimelineTaskPresentation(item, { currentWeek, relatedTipTitle: relatedGroup?.title });
  const checkboxId = `${item.id}-checkbox`;
  const hasCategory = item.category !== "algemeen";
  const hasTipLink = !!relatedGroup && relatedGroup.item_ids.length > 0;
  const hasDetails = !item.completed && (hasCategory || !!presentation.priority || item.category === "medisch" || hasTipLink);
  const hideTiming = thisWeek && presentation.timingLabel.startsWith("Past bij week");
  const flag = showFlag && presentation.priority === "hoog";

  async function toggle(checked: boolean) {
    const active = document.activeElement;
    if (active?.id !== checkboxId || !active.matches(":focus-visible")) {
      return onToggle(item.id, checked);
    }

    // Keep the neighbours from before the refresh, even if a new task fills the last slot.
    const list = active.closest("[data-task-list]");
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
          {hasDetails ? (
            <button
              type="button"
              className="-my-3 flex w-full items-start gap-2 rounded-sm py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen((value) => !value)}
            >
              <span className="min-w-0 flex-1 font-medium leading-5 text-foreground">{presentation.title}</span>
              <ChevronDown className={cn("mt-0.5 h-4 w-4 shrink-0 text-muted-foreground", open && "rotate-180")} aria-hidden="true" />
            </button>
          ) : (
            <div className={cn("font-medium leading-5 text-foreground", item.completed && "line-through")}>
              {presentation.title}
            </div>
          )}
          {!item.completed && (
            <>
              {(!hideTiming || flag) && (
                <p className={cn("flex items-center gap-2 text-xs text-muted-foreground", hasDetails ? "mt-3" : "mt-1")}>
                  {!hideTiming && <span>{presentation.timingLabel}</span>}
                  {flag && <Flag className="h-4 w-4 shrink-0 text-primary" aria-label="Hoge prioriteit" role="img" />}
                </p>
              )}
              {presentation.noteParts.length > 0 && (
                <p className={cn("text-sm leading-5 text-muted-foreground", hasDetails && hideTiming && !flag ? "mt-3" : "mt-1")}>
                  {presentation.noteParts.map((part, index) =>
                    typeof part === "string" ? (
                      part
                    ) : (
                      <a
                        key={index}
                        href={part.href}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-11 items-center rounded-sm text-foreground underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        {part.label}
                      </a>
                    )
                  )}
                </p>
              )}
              {hasDetails && (
                <div id={panelId} hidden={!open} className="motion-feedback space-y-2 pb-1 pt-3 text-sm text-muted-foreground">
                  {(hasCategory || presentation.priority) && (
                    <p className="text-xs">
                      {[hasCategory ? presentation.categoryLabel : null, presentation.priority ? priorityLabels[presentation.priority] : null].filter(Boolean).join(" · ")}
                    </p>
                  )}
                  {item.category === "medisch" && <p>Plan of bevestig dit met je zorgverlener.</p>}
                  {relatedGroup && hasTipLink && (
                    <Link
                      to={`/tips?groep=${relatedGroup.group_nr}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-sm text-foreground underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <Lightbulb className="h-4 w-4" aria-hidden="true" />
                      {presentation.tipTitle ?? relatedGroup.title}
                    </Link>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
