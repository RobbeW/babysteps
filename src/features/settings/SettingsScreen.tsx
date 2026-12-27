import { useState } from "react";
import { Navigate } from "react-router-dom";
import { RepositorySection } from "@/components/RepositorySection";
import { PregnancyDateForm } from "@/components/pregnancy/PregnancyDateForm";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PregnancyProfile } from "@/data/schema";
import { getProfile } from "@/db/repositories";
import { useRepositoryRefresh } from "@/db/useRepositoryRefresh";

export function SettingsScreen() {
  const [profile, setProfile] = useState<PregnancyProfile | null>(null);
  const source = useRepositoryRefresh(getProfile, setProfile);

  if (source.hasData && !profile) return <Navigate to="/onboarding" replace />;

  return (
    <RepositorySection source={source} title="Instellingen">
      <h1 className="text-2xl font-semibold tracking-normal">Instellingen</h1>
      <Card>
        <CardHeader>
          <CardTitle>Kies een datum</CardTitle>
          <CardDescription>Met deze datum berekent babysteps welke taken nu aan bod komen.</CardDescription>
        </CardHeader>
        <CardContent>
          {profile && <PregnancyDateForm profile={profile} />}
        </CardContent>
      </Card>
      <Alert>
        <AlertTitle>Privé en lokaal</AlertTitle>
        <AlertDescription>
          Je planning blijft in deze browser op dit toestel. Je hebt geen account nodig.
        </AlertDescription>
      </Alert>
    </RepositorySection>
  );
}
