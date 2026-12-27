import { useState } from "react";
import { BackLink } from "@/app/shell/BackLink";
import { BirthDateForm } from "@/components/pregnancy/BirthDateForm";
import { Button } from "@/components/ui/button";
import { Navigate } from "react-router-dom";
import { RepositorySection } from "@/components/RepositorySection";
import { PregnancyDateForm } from "@/components/pregnancy/PregnancyDateForm";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PregnancyProfile } from "@/data/schema";
import { getProfile, saveBirthDate } from "@/db/repositories";
import { useRepositoryRefresh } from "@/db/useRepositoryRefresh";
import { calculatePregnancyProgress, canAddBirthDate, formatLocalDate } from "@/lib/pregnancyDates";

function progressFor(profile: PregnancyProfile | null) {
  if (!profile) return null;
  try {
    return { ...calculatePregnancyProgress(profile), birth_date: profile.birth_date };
  } catch {
    // An unreadable stored date is corrected in the date form first.
    return null;
  }
}

export function SettingsScreen() {
  const [profile, setProfile] = useState<PregnancyProfile | null>(null);
  const source = useRepositoryRefresh(getProfile, setProfile);

  const progress = progressFor(profile);

  if (source.hasData && !profile) return <Navigate to="/onboarding" replace />;

  return (
    <RepositorySection source={source} title="Instellingen">
      <header className="space-y-1">
        <BackLink to="/vandaag" label="Vandaag" />
        <h1 className="text-2xl font-semibold tracking-normal">Instellingen</h1>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Kies een datum</CardTitle>
          <CardDescription>Met deze datum berekent babysteps welke taken nu aan bod komen.</CardDescription>
        </CardHeader>
        <CardContent>
          {profile && <PregnancyDateForm profile={profile} onSaved={() => void source.refresh()} />}
        </CardContent>
      </Card>
      {(profile?.birth_date || (progress && canAddBirthDate(progress))) && (
        <Card>
          <CardHeader>
            <CardTitle>Geboortedatum</CardTitle>
            {profile?.birth_date && <CardDescription>Geboren op {formatLocalDate(profile.birth_date)}</CardDescription>}
          </CardHeader>
          <CardContent>
            {profile?.birth_date ? (
              <Button type="button" variant="outline" onClick={() => void source.save(() => saveBirthDate(null))}>
                Verwijder geboortedatum
              </Button>
            ) : progress && (
              <BirthDateForm dueDate={progress.due_date} onSave={(date) => source.save(() => saveBirthDate(date))} />
            )}
          </CardContent>
        </Card>
      )}
      <Alert>
        <AlertTitle>Privé en lokaal</AlertTitle>
        <AlertDescription>
          Je planning blijft in deze browser op dit toestel. Je hebt geen account nodig.
        </AlertDescription>
      </Alert>
    </RepositorySection>
  );
}
