import { useEffect, useMemo, useRef, useState } from "react";
import { saveBirthPlanAnswer, type BirthPlanAnswerMap } from "@/db/repositories";

export type AnswerStatus = "saving" | "saved" | "failed";

// The shell owns the session so an unsaved answer survives navigation between screens.
export function useBirthPlanAnswers() {
  const [stored, setStored] = useState<BirthPlanAnswerMap>({});
  const [drafts, setDrafts] = useState<BirthPlanAnswerMap>({});
  const [statuses, setStatuses] = useState<Record<string, AnswerStatus>>({});
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const pending = useRef(new Map<string, { answer: string }>());
  const hasUnsavedAnswers = Object.values(statuses).some((status) => status !== "saved");

  useEffect(() => {
    if (!hasUnsavedAnswers) return;
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [hasUnsavedAnswers]);

  // Keep the latest edit over any older checklist refresh, including a cleared answer.
  const answers = useMemo(() => ({ ...stored, ...drafts }), [stored, drafts]);

  async function saveLatest(id: string) {
    let edit = pending.current.get(id);
    while (edit) {
      let status: AnswerStatus = "saved";
      try {
        await saveBirthPlanAnswer(id, edit.answer);
      } catch {
        status = "failed";
      }
      if (pending.current.get(id) === edit) {
        pending.current.delete(id);
        setStatuses((current) => ({ ...current, [id]: status }));
        if (status === "saved") setLastSaved(id);
        return;
      }
      edit = pending.current.get(id);
    }
  }

  function updateAnswer(id: string, answer: string) {
    setDrafts((current) => ({ ...current, [id]: answer }));
    setStatuses((current) => ({ ...current, [id]: "saving" }));
    // One writer per question. Coalesce edits made while the previous write runs.
    const writing = pending.current.has(id);
    pending.current.set(id, { answer });
    if (!writing) void saveLatest(id);
  }

  return { answers, lastSaved, setStored, statuses, updateAnswer };
}


export type BirthPlanSession = ReturnType<typeof useBirthPlanAnswers>;
