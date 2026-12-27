import { useId, useState } from "react";
import { CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { TimelineMonthGroup } from "@/db/repositories";
import { TimelineTaskList } from "@/features/timeline/TimelineTaskList";

export function MonthList({
  months,
  currentWeek,
  onToggle
}: {
  months: TimelineMonthGroup[];
  currentWeek: number | null;
  onToggle: (itemId: string, completed: boolean) => Promise<void>;
}) {
  const activeMonth = currentWeek === null
    ? null
    : months.find((month) => month.weeks.some((week) => week >= currentWeek))?.month ?? months[months.length - 1]?.month;

  return (
    <div className="motion-list space-y-3">
      {months.length === 0 && <p>Er zijn geen taken per maand.</p>}
      {months.map((month) => (
        <MonthCard
          key={month.month}
          month={month}
          isActive={month.month === activeMonth}
          onToggle={onToggle}
          currentWeek={currentWeek}
        />
      ))}
    </div>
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
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const percentage = month.total === 0 ? 0 : Math.round((month.completed / month.total) * 100);
  const openItems = month.items.filter((item) => !item.completed);
  const previewLimit = isActive ? 6 : 3;
  const visibleItems = expanded ? openItems : openItems.slice(0, previewLimit);
  const openCount = openItems.length;
  const firstWeek = month.weeks[0];
  const lastWeek = month.weeks[month.weeks.length - 1];

  return (
    <Card className={isActive ? "border-primary" : undefined}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle>{month.title}</CardTitle>
            {firstWeek !== undefined && (
              <CardDescription>
                {firstWeek === lastWeek ? `Week ${firstWeek}` : `Week ${firstWeek} tot en met ${lastWeek}`}
              </CardDescription>
            )}
          </div>
          <CalendarRange className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Progress value={percentage} aria-label={`Afgevinkte taken in ${month.title}`} />
        <p className="text-sm">
          {month.total === 1 ? `${month.completed} van 1 taak afgevinkt` : `${month.completed} van ${month.total} taken afgevinkt`}
        </p>
        {openCount > previewLimit && (
          <p className="text-sm text-muted-foreground">
            Je ziet {visibleItems.length} van de {openCount} open taken.
          </p>
        )}
        {openCount > previewLimit && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? "Toon minder" : `Toon alle ${openCount} taken`}
          </Button>
        )}
        <div id={listId}>
          <TimelineTaskList
            items={visibleItems}
            onToggle={onToggle}
            currentWeek={currentWeek}
            emptyText="Alles in deze maand is afgevinkt."
            variant="embedded"
          />
        </div>
      </CardContent>
    </Card>
  );
}
