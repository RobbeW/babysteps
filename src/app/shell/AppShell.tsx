import { CalendarDays, CheckSquare, Home } from "lucide-react";
import { useLayoutEffect, useRef, type CSSProperties, type MouseEvent } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useBirthPlanAnswers } from "@/features/purchases/useBirthPlanAnswers";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/vandaag", label: "Vandaag", icon: Home },
  { to: "/planner", label: "Planner", icon: CalendarDays },
  { to: "/lijsten", label: "Lijsten", icon: CheckSquare }
];

export function AppShell() {
  const location = useLocation();
  const birthPlan = useBirthPlanAnswers();
  const main = useRef<HTMLElement>(null);
  const keyboardLink = useRef<HTMLAnchorElement | null>(null);

  function rememberLink(event: MouseEvent<HTMLDivElement>) {
    const link = (event.target as Element).closest("a");
    keyboardLink.current = event.detail === 0 && link && !link.target ? link : null;
  }

  useLayoutEffect(() => {
    const container = main.current;
    const link = keyboardLink.current;
    keyboardLink.current = null;
    if (!container || !link) return;

    // Wait for the loaded screen heading, not its temporary loading title.
    const observer = new MutationObserver(focusHeading);
    function focusHeading() {
      if (document.activeElement !== document.body && document.activeElement !== link) {
        observer.disconnect();
        return;
      }
      const heading = container?.querySelector("h1");
      if (!heading || heading.closest('[aria-busy="true"]')) return;
      observer.disconnect();
      heading.tabIndex = -1;
      heading.focus();
    }
    observer.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-busy"] });
    focusHeading();
    return () => observer.disconnect();
  }, [location.pathname]);

  const activeNavIndex = navItems.findIndex((item) => location.pathname === item.to);

  return (
    <div className="app-shell min-h-dvh bg-background text-foreground" onClickCapture={rememberLink}>
      <main ref={main} className="mx-auto min-h-dvh w-full max-w-md px-4 pb-28 pt-5">
        <div key={location.pathname}>
          <Outlet context={birthPlan} />
        </div>
      </main>
      <nav className="app-navigation fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-safe-bottom shadow-[0_-12px_30px_rgba(31,41,51,0.08)] backdrop-blur">
        <div
          className="app-navigation__inner mx-auto grid max-w-md grid-cols-3 px-4 py-2"
          style={{ "--active-nav-index": activeNavIndex } as CSSProperties}
        >
          {activeNavIndex >= 0 && <span className="app-navigation__indicator" aria-hidden="true" />}
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end
              className={({ isActive }) =>
                cn(
                  "motion-nav-item flex min-h-14 flex-col items-center justify-center gap-1 rounded-md px-1 text-[0.68rem] font-medium text-foreground",
                  "active:scale-[0.98]",
                  isActive && "font-semibold"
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
