import type { TimelineItemView } from "@/db/repositories";
import { TimelineTaskList } from "@/features/timeline/TimelineTaskList";

type CompletedTimelinePanelProps = {
  items: TimelineItemView[];
  onToggle: (itemId: string, completed: boolean) => Promise<void>;
  currentWeek?: number | null;
};

export function CompletedTimelinePanel({ items, onToggle, currentWeek }: CompletedTimelinePanelProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section className="motion-content space-y-3 rounded-md border border-border/80 bg-card/70 p-3" data-completed-timeline-panel>
      <h2 className="text-sm font-medium">Laatst afgevinkt</h2>
      <TimelineTaskList
        items={items}
        onToggle={onToggle}
        currentWeek={currentWeek}
        showCompleted
        emptyText="Nog niets afgevinkt."
        variant="embedded"
      />
    </section>
  );
}
