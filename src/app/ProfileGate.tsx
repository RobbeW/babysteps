import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { getProfile } from "@/db/repositories";

type ProfileGateStatus = "loading" | "ready" | "missing";

export function ProfileGate() {
  const [status, setStatus] = useState<ProfileGateStatus>("loading");

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      const profile = await getProfile();
      if (isMounted) {
        setStatus(profile ? "ready" : "missing");
      }
    }

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  if (status === "loading") {
    return (
      <main className="motion-page mx-auto flex min-h-dvh w-full max-w-md items-center px-4 text-sm text-muted-foreground">
        babysteps wordt geladen...
      </main>
    );
  }

  if (status === "missing") {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}
