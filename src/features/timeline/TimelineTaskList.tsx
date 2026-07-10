import { CheckCircle2, Lightbulb } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { getTipGroups, type TimelineItemView } from "@/db/repositories";
import { cn } from "@/lib/utils";
import { getTimelineTaskPresentation } from "@/features/timeline/timelineTaskPresentation";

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
        <TimelineTaskCard
          key={item.id}
          item={item}
          onToggle={onToggle}
          currentWeek={currentWeek}
          variant={variant}
        />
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
  onToggle: (itemId: string, completed: boolean) => Promise<void>;
  currentWeek: number | null;
  variant: TimelineTaskListProps["variant"];
}) {
  const relatedTipNumber = getTimelineTaskPresentation(item).relatedTipNumber;
  const relatedTipTitle = relatedTipNumber ? tipGroupsByNumber.get(relatedTipNumber)?.title : null;
  const presentation = getTimelineTaskPresentation(item, { currentWeek, relatedTipTitle });
  const checkboxId = `${item.id}-checkbox`;

  return (
    <article
      className={cn(
        "motion-task-card relative overflow-hidden rounded-md border p-3 text-sm transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out",
        variant === "embedded" ? "border-border/70 bg-background" : "bg-card",
        item.completed && "is-complete bg-muted/40 text-muted-foreground"
      )}
    >
      <div className="flex items-start gap-3">
        <Checkbox
          id={checkboxId}
          checked={item.completed}
          aria-label={`${presentation.title} afronden`}
          onCheckedChange={(checked) => void onToggle(item.id, checked === true)}
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div
            className={cn(
              "font-medium leading-5 text-foreground",
              item.completed && "text-muted-foreground line-through"
            )}
          >
            {presentation.title}
          </div>

          <p className="text-sm leading-5 text-muted-foreground">{presentation.context}</p>

          {presentation.note ? <p className="text-xs leading-5 text-muted-foreground">Nota: {presentation.note}</p> : null}

          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{presentation.timingLabel}</Badge>
            <Badge variant="secondary">{presentation.categoryLabel}</Badge>
            {item.priority ? (
              <Badge variant={item.priority === "hoog" ? "default" : "outline"}>{priorityLabels[item.priority]}</Badge>
            ) : null}
          </div>

          {presentation.relatedTipNumber ? (
            <Button asChild variant="ghost" size="sm" className="min-h-8 px-2">
              <Link to={`/tips?groep=${presentation.relatedTipNumber}`}>
                <Lightbulb className="h-4 w-4" aria-hidden="true" />
                {presentation.tipTitle ?? `Tips nr. ${presentation.relatedTipNumber}`}
              </Link>
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
