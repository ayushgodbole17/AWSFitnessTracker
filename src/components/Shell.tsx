import { ChartLine, Dumbbell, History, LogOut, Trophy } from "lucide-react";
import { useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { signOut } from "../lib/auth";
import { stopRest, useNow, useRest, useRestAlert } from "../lib/clock";
import { formatClock } from "../lib/format";
import { FirstTimeDetails } from "./BodyDetails";
import { ErrorBoundary } from "./ErrorBoundary";
import { Button } from "./ui";

const TABS = [
  { to: "/log", label: "Log", icon: Dumbbell },
  { to: "/history", label: "History", icon: History },
  { to: "/progress", label: "Progress", icon: ChartLine },
  { to: "/group", label: "Group", icon: Trophy },
];

const RestBar = () => {
  const { endsAt, duration } = useRest();
  useRestAlert(endsAt);
  const now = useNow(250, endsAt > 0);
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  if (!endsAt) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 bg-raised md:bottom-0">
      <div
        className="h-1 origin-left bg-chalk"
        style={{ transform: `scaleX(${Math.min(1, left / duration)})` }}
      />
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-1.5">
        {left ? (
          <span role="timer" className="flex items-baseline gap-3">
            <span className="text-dust">Rest</span>
            <span className="plate-type text-2xl tabular-nums">{formatClock(Math.min(left, duration))}</span>
          </span>
        ) : (
          <span role="status" className="plate-type text-2xl">Rest is over</span>
        )}
        <Button variant="ghost" onClick={stopRest}>
          {left ? "Skip rest" : "OK"}
        </Button>
      </div>
    </div>
  );
};

export const Shell = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    // Braces matter: newer Chrome returns a promise here, which React would treat as a cleanup function.
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <>
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-5 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-2">
        <span className="plate-type text-lg">G Fitness</span>
        <div className="flex items-center gap-2">
          <nav
            aria-label="Main"
            className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-raised bg-floor pb-[env(safe-area-inset-bottom)] md:static md:flex md:gap-1 md:border-0 md:p-0"
          >
            {TABS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold md:h-11 md:flex-row md:gap-2 md:rounded-[10px] md:px-4 md:text-sm ${
                    isActive ? "text-chalk md:bg-raised" : "text-dust hover:text-chalk"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={20} strokeWidth={isActive ? 2.6 : 1.8} aria-hidden />
                    {label}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <Button variant="ghost" aria-label="Sign out" title="Sign out" onClick={signOut} className="w-12 px-0">
            <LogOut size={19} />
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pt-4 sm:px-5 pb-44 md:pb-28">
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <RestBar />
      <FirstTimeDetails />
    </>
  );
};
