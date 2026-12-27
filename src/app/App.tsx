import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/app/shell/AppShell";
import { ProfileGate } from "@/app/ProfileGate";
import { OnboardingScreen } from "@/features/onboarding/OnboardingScreen";
import { PlannerScreen } from "@/features/planner/PlannerScreen";
import { SettingsScreen } from "@/features/settings/SettingsScreen";
import { TimelineScreen } from "@/features/timeline/TimelineScreen";
import { TipsScreen } from "@/features/tips/TipsScreen";
import { TodayScreen } from "@/features/today/TodayScreen";
import { ListsScreen } from "@/features/purchases/ListsScreen";

export function App() {
  return (
    <Routes>
      <Route path="/onboarding" element={<OnboardingScreen />} />
      <Route element={<ProfileGate />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/vandaag" replace />} />
          <Route path="/vandaag" element={<TodayScreen />} />
          <Route path="/planner" element={<PlannerScreen />} />
          <Route path="/tijdlijn" element={<TimelineScreen />} />
          <Route path="/lijsten" element={<ListsScreen />} />
          <Route path="/tips" element={<TipsScreen />} />
          <Route path="/maand" element={<Navigate to="/planner" replace />} />
          <Route path="/instellingen" element={<SettingsScreen />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/vandaag" replace />} />
    </Routes>
  );
}
