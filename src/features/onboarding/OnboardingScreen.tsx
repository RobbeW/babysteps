import { CalendarDays } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PregnancyDateForm } from "@/components/pregnancy/PregnancyDateForm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function OnboardingScreen() {
  const navigate = useNavigate();

  return (
    <main className="motion-page mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center bg-background px-4 py-6 text-foreground">
      <section className="motion-stagger space-y-4">
        <div className="space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <CalendarDays className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold tracking-normal">Wanneer ben je uitgerekend?</h1>
          <p className="text-sm text-foreground">
            Vul je uitgerekende datum in of de eerste dag van je laatste menstruatie. Je kunt dit later aanpassen.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Kies een datum</CardTitle>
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
