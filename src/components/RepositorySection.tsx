import { useLayoutEffect, useRef, type ReactNode } from "react";
import { LoadingStatus } from "@/components/LoadingStatus";
import { Button } from "@/components/ui/button";
import type { RepositoryState } from "@/db/useRepositoryRefresh";

type RepositorySectionProps = {
  source: RepositoryState;
  title: string;
  children: ReactNode;
};

function WriteFailure() {
  const notice = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const message = notice.current;
    const section = message?.parentElement;
    if (!message || !section) return;

    // Keep the original control available for retry, including when tabbing back up the list.
    function revealControl() {
      const control = document.activeElement;
      if (!(control instanceof HTMLElement) || !section?.contains(control)) return;
      if (control.getBoundingClientRect().top < (message?.getBoundingClientRect().bottom ?? 0) + 8) {
        control.scrollIntoView({ block: "center", behavior: "instant" });
      }
    }

    revealControl();
    section.addEventListener("focusin", revealControl);
    return () => section.removeEventListener("focusin", revealControl);
  }, []);

  return (
    <p ref={notice} role="alert" className="sticky top-0 z-10 rounded-md border bg-card p-3 text-sm text-destructive">
      Je wijziging is niet bewaard. Probeer het opnieuw.
    </p>
  );
}

export function RepositorySection({ source, title, children }: RepositorySectionProps) {
  const pending = source.status === "loading";
  return (
    <section className="space-y-4" aria-busy={pending}>
      {source.status === "failed" && !source.hasData && <h1 className="text-2xl font-semibold">{title}</h1>}
      {pending && !source.hasData && <LoadingStatus title={title} />}
      {source.status === "failed" && (
        <div className="space-y-3 rounded-lg border bg-card p-4">
          <p role="alert">
            {source.hasData
              ? "Bijwerken is niet gelukt. Je ziet nog de vorige gegevens."
              : "De gegevens konden niet worden geladen."}
          </p>
          <Button type="button" className="min-h-11" variant="outline" onClick={() => void source.refresh()}>
            Probeer opnieuw
          </Button>
        </div>
      )}
      {source.writeFailed && <WriteFailure />}
      {source.hasData && children}
    </section>
  );
}
