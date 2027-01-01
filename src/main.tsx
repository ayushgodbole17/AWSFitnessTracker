import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { Toaster } from "sonner";
import "@fontsource-variable/archivo/wdth.css";
import "./styles.css";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Shell } from "./components/Shell";
import { isRetryable } from "./lib/api";
import { useEmail } from "./lib/auth";
import { Group } from "./pages/Group";
import { History } from "./pages/History";
import { EditWorkout, LogWorkout } from "./pages/Log";
import { Login } from "./pages/Login";
import { Progress } from "./pages/Progress";

const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: (count, error) => isRetryable(error) && count < 2,
    },
  },
});

const App = () => {
  const email = useEmail();
  // Never leave one person's workouts in memory for the next.
  useEffect(() => {
    if (!email) client.clear();
  }, [email]);

  if (!email) return <Login />;
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/log" element={<LogWorkout />} />
        <Route path="/history" element={<History />} />
        <Route path="/history/:id/edit" element={<EditWorkout />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/group" element={<Group />} />
        <Route path="*" element={<Navigate to="/log" replace />} />
      </Route>
    </Routes>
  );
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={client}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
        <Toaster
          theme="dark"
          position="top-center"
          toastOptions={{
            style: { background: "var(--color-raised)", border: "1px solid var(--color-edge)", color: "var(--color-chalk)", fontFamily: "inherit", fontSize: "1rem" },
          }}
        />
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
