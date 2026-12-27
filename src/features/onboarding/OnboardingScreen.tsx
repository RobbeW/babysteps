import { CalendarDays } from "lucide-react";
import { useLayoutEffect } from "react";
import { useNavigate } from "react-router-dom";
import { playLaunch } from "@/app/launch";
import { PregnancyDateForm } from "@/components/pregnancy/PregnancyDateForm";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";

export function OnboardingScreen() {
  const navigate = useNavigate();

  useLayoutEffect(playLaunch, []);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center bg-background px-4 py-6 text-foreground">
      <section className="space-y-4">
        <div className="space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <CalendarDays className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold tracking-normal">Welke datum wil je gebruiken?</h1>
          <p className="text-sm text-foreground">
            Vul je uitgerekende datum in of de eerste dag van je laatste menstruatie. Je kunt dit later aanpassen.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardDescription>Je planning blijft in deze browser op dit toestel. Je hebt geen account nodig.</CardDescription>
          </CardHeader>
          <CardContent>
            <PregnancyDateForm onContinue={() => navigate("/vandaag", { replace: true })} />
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
