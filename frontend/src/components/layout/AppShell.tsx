import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

export function AppShell() {
  const location = useLocation();
  const first = useRef(true);

  // On navigation, move focus to the new page's <h1> so screen readers announce it.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      document.querySelector<HTMLElement>("[data-page-heading]")?.focus();
    }, 50);
    return () => clearTimeout(t);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen">
      <a
        href="#main"
        className="sr-only-focusable fixed top-3 left-3 z-50 rounded-xl bg-accent-700 px-4 py-3 font-bold text-white"
      >
        Skip to main content
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1400px] flex-1 px-8 py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
