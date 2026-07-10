import { Baby, Sparkles } from "lucide-react";
import type { PregnancyProgress } from "@/lib/pregnancyDates";

type PregnancyMilestoneProps = {
  progress: PregnancyProgress;
  variant?: "default" | "preview";
};

export function PregnancyMilestone({ progress, variant = "default" }: PregnancyMilestoneProps) {
  const trimester = progress.trimester ? `Trimester ${progress.trimester}` : "Jouw planning";
  const weekLabel = progress.is_postpartum ? "Na de bevalling" : `Week ${progress.current_week}`;

  return (
    <section className={`pregnancy-milestone pregnancy-milestone--${variant}`} aria-label={`${weekLabel}, ${trimester}`}>
      <div className="pregnancy-milestone__mark" aria-hidden="true">
        <span className="pregnancy-milestone__halo" />
        <Baby className="h-7 w-7" strokeWidth={1.8} />
      </div>
      <div className="min-w-0">
        <p className="pregnancy-milestone__eyebrow">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Jouw moment
        </p>
        <p className="pregnancy-milestone__title">{weekLabel}</p>
        <p className="pregnancy-milestone__detail">
          {progress.is_postpartum ? "De eerste weken met je baby." : `${trimester} · ${progress.days_in_week} dagen in deze week`}
        </p>
      </div>
    </section>
  );
}
