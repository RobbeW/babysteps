import { useEffect, useState } from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
  getProfileProgress,
  getTimelineItems,
  setTimelineItemCompleted,
  type TimelineItemView
} from "@/db/repositories";
import { TimelineTaskList } from "@/features/timeline/TimelineTaskList";
import type { PregnancyProgress } from "@/lib/pregnancyDates";

export function TimelineScreen() {
  const [items, setItems] = useState<TimelineItemView[]>([]);
  const [profile, setProfile] = useState<PregnancyProgress | null>(null);

  async function loadItems() {
    const [timelineItems, progress] = await Promise.all([getTimelineItems(), getProfileProgress()]);
    setItems(timelineItems);
    setProfile(progress);
  }

  async function toggleItem(itemId: string, completed: boolean) {
    await setTimelineItemCompleted(itemId, completed);
    await loadItems();
  }

  useEffect(() => {
    void loadItems();
  }, []);

  const visibleItems = items.filter((item) => !item.hidden).slice(0, 24);

  return (
    <section className="motion-stagger space-y-4">
      <h1 className="text-2xl font-semibold tracking-normal">Tijdlijn</h1>
      <Accordion type="single" collapsible>
        <AccordionItem value="taken">
          <AccordionTrigger>{items.length || "..."} workbooktaken</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-3">
              <TimelineTaskList
                items={visibleItems}
                onToggle={toggleItem}
                currentWeek={profile?.current_week}
                showCompleted
                emptyText="Geen workbooktaken gevonden."
              />
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </section>
  );
}
