import { Baby, Sparkles } from "lucide-react";
import { pregnancyProgressLabel, type PregnancyProgress } from "@/lib/pregnancyDates";

type PregnancyMilestoneProps = {
  progress: PregnancyProgress;
  variant?: "default" | "preview";
};

export function PregnancyMilestone({ progress, variant = "default" }: PregnancyMilestoneProps) {
  const isOutsidePlanning = progress.is_before_pregnancy || progress.is_postpartum;
  const trimester = progress.trimester ? `Trimester ${progress.trimester}` : "Je planning";
  const duration = pregnancyProgressLabel(progress);
  const title = isOutsidePlanning ? "Je planning" : duration;
  const detail = isOutsidePlanning ? duration : trimester;

  return (
    <section className={`pregnancy-milestone pregnancy-milestone--${variant}`} aria-label={title}>
      <div className="pregnancy-milestone__mark" aria-hidden="true">
        {isOutsidePlanning ? <Sparkles className="h-7 w-7" strokeWidth={1.8} /> : <Baby className="h-7 w-7" strokeWidth={1.8} />}
      </div>
      <div className="min-w-0">
        <p className="pregnancy-milestone__title">{title}</p>
        <p className="pregnancy-milestone__detail">
          {detail}
        </p>
      </div>
    </section>
  );
}
