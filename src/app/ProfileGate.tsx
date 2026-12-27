import { useEffect, useLayoutEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { endLaunch } from "@/app/launch";
import { LoadingStatus } from "@/components/LoadingStatus";
import { Button } from "@/components/ui/button";
import { getProfile } from "@/db/repositories";

type ProfileGateStatus = "loading" | "ready" | "missing" | "failed";

export function ProfileGate() {
  const [status, setStatus] = useState<ProfileGateStatus>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        const profile = await getProfile();
        if (isMounted) setStatus(profile ? "ready" : "missing");
      } catch {
        if (isMounted) setStatus("failed");
      }
    }

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, [attempt]);

  useLayoutEffect(() => {
    if (status === "ready" || status === "failed") endLaunch();
  }, [status]);

  if (status === "failed") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4">
        <h1 className="text-xl font-semibold" role="alert">Je planning kon niet worden geladen.</h1>
        <Button
          variant="outline"
          className="min-h-11 self-start"
          onClick={() => {
            setStatus("loading");
            setAttempt((value) => value + 1);
          }}
        >
          Probeer opnieuw
        </Button>
      </main>
    );
  }

  if (status === "loading") {
    return (
      <main aria-busy="true" className="mx-auto flex min-h-dvh w-full max-w-md items-center px-4 text-sm">
        <LoadingStatus />
      </main>
    );
  }

  if (status === "missing") {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}
