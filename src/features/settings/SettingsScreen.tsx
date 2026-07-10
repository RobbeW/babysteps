import { useEffect, useMemo, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getProfile, saveProfile } from "@/db/repositories";
import {
  calculatePregnancyProgress,
  differenceInCalendarDays,
  dueDateFromLastMenstrualPeriod,
  lastMenstrualPeriodFromDueDate,
  pregnancyProgressLabel,
  todayIsoDate,
  type PregnancyDatingMethod
} from "@/lib/pregnancyDates";

export function SettingsScreen() {
  const [datingMethod, setDatingMethod] = useState<PregnancyDatingMethod>("last_menstrual_period");
  const [lastMenstrualPeriod, setLastMenstrualPeriod] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const today = todayIsoDate();

  useEffect(() => {
    async function loadProfile() {
      const profile = await getProfile();
      if (!profile) {
        return;
      }

      setDatingMethod(profile.dating_method);
      setLastMenstrualPeriod(profile.last_menstrual_period ?? "");
      setDueDate(profile.due_date ?? "");
    }

    void loadProfile();
  }, []);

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

  async function handleSave() {
    setMessage(null);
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

      setMessage("Datum bewaard.");
    } catch {
      setError("Vul een geldige datum in.");
    }
  }

  return (
    <section className="motion-stagger space-y-4">
      <h1 className="text-2xl font-semibold tracking-normal">Instellingen</h1>
      <Card>
        <CardHeader>
          <CardTitle>Zwangerschapsdatum</CardTitle>
          <CardDescription>Deze datum bepaalt welke taken en tips actueel zijn.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={datingMethod} onValueChange={(value) => setDatingMethod(value as PregnancyDatingMethod)}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="last_menstrual_period">Laatste menstruatie</TabsTrigger>
              <TabsTrigger value="due_date">Uitgerekend</TabsTrigger>
            </TabsList>
            <TabsContent value="last_menstrual_period" className="space-y-2">
              <label className="block text-sm font-medium" htmlFor="settings-last-menstrual-period">
                Eerste dag van je laatste menstruatie
              </label>
              <Input
                id="settings-last-menstrual-period"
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
              <label className="block text-sm font-medium" htmlFor="settings-due-date">
                Uitgerekende datum
              </label>
              <Input
                id="settings-due-date"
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

          {preview ? (
            <div className="motion-feedback rounded-md bg-muted p-3 text-sm">
              <div className="font-medium">Vandaag: {pregnancyProgressLabel(preview)}</div>
              <div className="text-muted-foreground">Uitgerekend: {preview.due_date}</div>
            </div>
          ) : null}

          {message ? <p className="motion-feedback text-sm text-success">{message}</p> : null}
          {error ? <p className="motion-feedback text-sm text-destructive">{error}</p> : null}

          <Button onClick={() => void handleSave()}>Bewaar datum</Button>
        </CardContent>
      </Card>
      <Alert>
        <AlertTitle>Privé en lokaal</AlertTitle>
        <AlertDescription>
          Deze app gebruikt geen accounts, analytics of tracking. Voortgang wordt lokaal bewaard.
        </AlertDescription>
      </Alert>
    </section>
  );
}
