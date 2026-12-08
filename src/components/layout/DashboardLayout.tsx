import { useState } from "react";
import { Link, Outlet, useMatch } from "react-router";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { isPrivilegedUser } from "../../features/auth/utils/access";
import { ShootingStarIcon } from "../../icons";
import DashboardSidebar from "./DashboardSidebar";
import DashboardTopbar from "./DashboardTopbar";

export default function DashboardLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { session } = useAuth();
  const isAnalysisPage = useMatch("/analytics/ai/*");
  const isPosPage = useMatch("/pos/*");
  const showAiShortcut = isPrivilegedUser(session?.role) && !isAnalysisPage && !isPosPage;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <DashboardSidebar
        isOpen={isSidebarOpen}
        onNavigate={() => setIsSidebarOpen(false)}
      />
      <div className="lg:pl-72">
        <DashboardTopbar onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)} />
        <main className={`px-4 pt-6 md:px-6 ${showAiShortcut ? "pb-[calc(6rem+env(safe-area-inset-bottom))]" : "pb-6"}`}>
          <Outlet />
        </main>
      </div>
      {showAiShortcut && (
        <Link
          to="/analytics/ai"
          aria-label="Buka Analisis AI"
          title="Buka Analisis AI"
          className="fixed right-[calc(1rem+env(safe-area-inset-right))] bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 inline-flex h-14 w-14 items-center justify-center gap-2 rounded-full bg-brand-500 text-sm font-semibold text-white shadow-theme-lg transition-colors hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-950 sm:w-auto sm:px-5"
        >
          <ShootingStarIcon className="h-6 w-6" aria-hidden="true" />
          <span className="hidden sm:inline">Analisis AI</span>
        </Link>
      )}
    </div>
  );
}
