import { useId, useRef, useState, type FormEvent } from "react";
import { PregnancyMilestone } from "@/components/pregnancy/PregnancyMilestone";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PregnancyProfile } from "@/data/schema";
import { saveProfile } from "@/db/repositories";
import {
  calculatePregnancyProgress,
  differenceInCalendarDays,
  formatLocalDate,
  pregnancyProgressLabel,
  todayIsoDate,
  type PregnancyDatingMethod
} from "@/lib/pregnancyDates";

type Props =
  | { profile: PregnancyProfile; onContinue?: never; onSaved?: () => void }
  | { profile?: never; onContinue: () => void; onSaved?: never };

function dateProgress(method: PregnancyDatingMethod, date: string, today: string) {
  if (!date) return null;
  try {
    return calculatePregnancyProgress({ dating_method: method, [method]: date, today });
  } catch {
    // An unreadable stored date must still leave the form available for correction.
    return null;
  }
}

export function PregnancyDateForm({ profile, onContinue, onSaved }: Props) {
  const [method, setMethod] = useState<PregnancyDatingMethod>(profile?.dating_method ?? "last_menstrual_period");
  const [date, setDate] = useState(profile?.[profile.dating_method] ?? "");
  const [fieldError, setFieldError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const revision = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const today = todayIsoDate();
  const isPeriod = method === "last_menstrual_period";
  const progress = dateProgress(method, date, today);
  const futurePeriod = isPeriod && progress?.is_before_pregnancy;
  const preview = futurePeriod ? null : progress;

  function edit(value: string) {
    revision.current += 1;
    setDate(value);
    setFieldError("");
    setConfirming(false);
    // Editing stays available, but a second write must wait for the first one.
    setSaveState((state) => state === "saving" ? state : "idle");
  }

  function changeMethod(value: string) {
    if (value !== "due_date" && value !== "last_menstrual_period") return;
    setMethod(value);
    edit(progress?.[value] ?? "");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saveState === "saving") return;
    if (!preview || !input.current?.validity.valid) {
      const error = futurePeriod
        ? "Kies vandaag of een eerdere datum."
        : input.current?.validity.badInput || date ? "Vul een geldige datum in." : "Vul een datum in.";
      setFieldError(error);
      input.current?.focus();
      return;
    }

    // Unusual dates ask for one confirmation and are never blocked.
    const unusual = preview.days_until_due_date < -42
      || differenceInCalendarDays(today, preview.pregnancy_start_date) > 42;
    if (unusual && !confirming) {
      setConfirming(true);
      return;
    }

    const version = revision.current;
    setSaveState("saving");
    try {
      await saveProfile({
        dating_method: method,
        last_menstrual_period: preview.last_menstrual_period,
        due_date: preview.due_date,
        pregnancy_start_date: preview.pregnancy_start_date,
        current_week: preview.current_week,
        preferred_language: "nl",
        couple_mode_enabled: profile?.couple_mode_enabled ?? true
      });
    } catch {
      setSaveState(revision.current === version ? "failed" : "idle");
      return;
    }
    if (revision.current !== version) {
      setSaveState("idle");
      return;
    }
    setSaveState("saved");
    setConfirming(false);
    onContinue?.();
    onSaved?.();
  }

  const id = (profile ? "settings-" : "") + (isPeriod ? "last-menstrual-period" : "due-date");
  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <Tabs value={method} onValueChange={changeMethod}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="last_menstrual_period">Laatste menstruatie</TabsTrigger>
          <TabsTrigger value="due_date">Uitgerekende datum</TabsTrigger>
        </TabsList>
        <TabsContent key={method} value={method} className="space-y-2">
          <label className="block text-sm font-medium" htmlFor={id}>
            {isPeriod ? "Eerste dag van je laatste menstruatie" : "Uitgerekende datum"}
          </label>
          <Input
            ref={input}
            id={id}
            type="date"
            required
            max={isPeriod ? today : undefined}
            value={date}
            onChange={(event) => edit(event.target.value)}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? errorId : undefined}
          />
          <p id={errorId} role="alert" className="text-sm text-destructive empty:mt-0">{fieldError}</p>
        </TabsContent>
      </Tabs>

      {preview && (onContinue ? (
        <PregnancyMilestone progress={preview} variant="preview" />
      ) : (
        <div className="motion-feedback rounded-md bg-muted p-3 text-sm">
          <div className="font-medium">{pregnancyProgressLabel(preview)}</div>
          {!preview.is_postpartum && !preview.is_before_pregnancy && (
            <div>Uitgerekend op {formatLocalDate(preview.due_date)}</div>
          )}
        </div>
      ))}

      {onContinue && (
        <Alert>
          <AlertTitle>Planning, geen diagnose</AlertTitle>
          <AlertDescription>
            Deze berekening helpt om taken te ordenen. Volg altijd de datum die je zorgverlener of echo bevestigt.
          </AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <p role="status" className="text-sm font-medium empty:hidden">
          {confirming && preview && `Klopt deze datum? Je uitgerekende datum wordt ${formatLocalDate(preview.due_date)}.`}
        </p>
        <p role="status" className={saveState === "failed" ? "text-sm text-destructive" : "text-sm"}>
          {saveState === "saving" && "Bezig met bewaren…"}
          {saveState === "failed" && "Je datum is niet bewaard. Probeer het opnieuw."}
          {saveState === "saved" && !onContinue && "Datum bewaard."}
        </p>
        <Button type="submit" className={onContinue ? "w-full" : undefined} disabled={saveState === "saving"}>
          {confirming ? "Ja, bewaar deze datum" : onContinue ? "Bewaar en ga verder" : "Bewaar datum"}
        </Button>
      </div>
    </form>
  );
}
