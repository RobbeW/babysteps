import { CalendarDays, CheckSquare, Home } from "lucide-react";
import type { CSSProperties } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/vandaag", label: "Vandaag", icon: Home },
  { to: "/planner", label: "Planner", icon: CalendarDays },
  { to: "/lijsten", label: "Lijsten", icon: CheckSquare }
];

export function AppShell() {
  const location = useLocation();
  const activeNavIndex = Math.max(
    0,
    navItems.findIndex((item) => location.pathname === item.to)
  );

  return (
    <div className="app-shell min-h-dvh bg-background text-foreground">
      <main className="mx-auto min-h-dvh w-full max-w-md px-4 pb-28 pt-5">
        <div key={location.pathname} className="motion-page">
          <Outlet />
        </div>
      </main>
      <nav className="app-navigation fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-safe-bottom shadow-[0_-12px_30px_rgba(31,41,51,0.08)] backdrop-blur">
        <div
          className="app-navigation__inner mx-auto grid max-w-md grid-cols-3 px-4 py-2"
          style={{ "--active-nav-index": activeNavIndex } as CSSProperties}
        >
          <span className="app-navigation__indicator" aria-hidden="true" />
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "motion-nav-item flex min-h-14 flex-col items-center justify-center gap-1 rounded-md px-1 text-[0.68rem] font-medium text-muted-foreground",
                  "active:scale-[0.98]",
                  isActive && "text-primary-foreground"
                )
              }
            >
              <item.icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
