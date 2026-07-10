import { useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { saveProfile } from "@/db/repositories";
import { PregnancyMilestone } from "@/components/pregnancy/PregnancyMilestone";
import {
  calculatePregnancyProgress,
  differenceInCalendarDays,
  dueDateFromLastMenstrualPeriod,
  lastMenstrualPeriodFromDueDate,
  todayIsoDate,
  type PregnancyDatingMethod
} from "@/lib/pregnancyDates";

export function OnboardingScreen() {
  const navigate = useNavigate();
  const [datingMethod, setDatingMethod] = useState<PregnancyDatingMethod>("last_menstrual_period");
  const [lastMenstrualPeriod, setLastMenstrualPeriod] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const today = todayIsoDate();

  const preview = useMemo(() => {
    try {
      if (datingMethod === "last_menstrual_period" && lastMenstrualPeriod) {
        return calculatePregnancyProgress({
          dating_method: datingMethod,
          last_menstrual_period: lastMenstrualPeriod,
          today
        });
      }

      if (datingMethod === "due_date" && dueDate) {
        return calculatePregnancyProgress({
          dating_method: datingMethod,
          due_date: dueDate,
          today
        });
      }
    } catch {
      return null;
    }

    return null;
  }, [datingMethod, dueDate, lastMenstrualPeriod, today]);

  async function handleSubmit() {
    setError(null);

    try {
      const progress =
        datingMethod === "last_menstrual_period"
          ? calculatePregnancyProgress({
              dating_method: datingMethod,
              last_menstrual_period: lastMenstrualPeriod,
              today
            })
          : calculatePregnancyProgress({
              dating_method: datingMethod,
              due_date: dueDate,
              today
            });

      if (datingMethod === "last_menstrual_period" && differenceInCalendarDays(lastMenstrualPeriod, today) < 0) {
        setError("Kies een datum die niet in de toekomst ligt.");
        return;
      }

      await saveProfile({
        dating_method: datingMethod,
        last_menstrual_period: progress.last_menstrual_period,
        due_date: progress.due_date,
        pregnancy_start_date: progress.pregnancy_start_date,
        current_week: progress.current_week,
        preferred_language: "nl",
        couple_mode_enabled: true
      });

      navigate("/vandaag", { replace: true });
    } catch {
      setError("Vul een geldige datum in.");
    }
  }

  return (
    <main className="motion-page mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center bg-background px-4 py-6 text-foreground">
      <section className="motion-stagger space-y-4">
        <div className="space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <CalendarDays className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold tracking-normal">Start met je timing</h1>
          <p className="text-sm text-muted-foreground">
            Kies een datum. babysteps gebruikt daarna de datum van dit toestel om je week en dagen te berekenen.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Zwangerschapsdatum</CardTitle>
            <CardDescription>De uitgerekende datum blijft later aanpasbaar.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Tabs value={datingMethod} onValueChange={(value) => setDatingMethod(value as PregnancyDatingMethod)}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="last_menstrual_period">Laatste menstruatie</TabsTrigger>
                <TabsTrigger value="due_date">Uitgerekend</TabsTrigger>
              </TabsList>
              <TabsContent value="last_menstrual_period" className="space-y-2">
                <label className="block text-sm font-medium" htmlFor="last-menstrual-period">
                  Eerste dag van je laatste menstruatie
                </label>
                <Input
                  id="last-menstrual-period"
                  type="date"
                  max={today}
                  value={lastMenstrualPeriod}
                  onChange={(event) => {
                    const value = event.target.value;
                    setLastMenstrualPeriod(value);
                    setDueDate(value ? dueDateFromLastMenstrualPeriod(value) : "");
                  }}
                />
              </TabsContent>
              <TabsContent value="due_date" className="space-y-2">
                <label className="block text-sm font-medium" htmlFor="due-date">
                  Uitgerekende datum
                </label>
                <Input
                  id="due-date"
                  type="date"
                  value={dueDate}
                  onChange={(event) => {
                    const value = event.target.value;
                    setDueDate(value);
                    setLastMenstrualPeriod(value ? lastMenstrualPeriodFromDueDate(value) : "");
                  }}
                />
              </TabsContent>
            </Tabs>

            {preview ? <PregnancyMilestone progress={preview} variant="preview" /> : null}

            {error ? (
              <Alert variant="destructive">
                <AlertTitle>Datum nakijken</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <Alert>
              <AlertTitle>Planning, geen diagnose</AlertTitle>
              <AlertDescription>
                Deze berekening helpt om taken te ordenen. Volg altijd de datum die je zorgverlener of echo bevestigt.
              </AlertDescription>
            </Alert>

            <Button className="w-full" onClick={() => void handleSubmit()}>
              Bewaar en ga verder
            </Button>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
