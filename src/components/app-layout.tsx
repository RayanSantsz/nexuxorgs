import type { ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { AppSidebar } from "./app-sidebar";
import { TopBar } from "./top-bar";
import { GlobalSearchDialog } from "./modals/global-search-dialog";
import { TaskDrawer } from "./modals/task-drawer";
import { CreateModals } from "./modals/create-modals";
import { useUI } from "./ui-context";
import { Sheet, SheetContent } from "@/components/ui/sheet";

export function AppLayout({ children }: { children: ReactNode }) {
  const { mobileNavOpen, setMobileNavOpen } = useUI();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isWide =
    pathname === "/office" ||
    pathname === "/agents" ||
    pathname === "/agent-editor" ||
    pathname === "/agent-creator" ||
    pathname === "/prospecting";

  return (
    <div className="flex min-h-screen bg-background text-foreground antialiased selection:bg-accent/20">
      {/* Desktop Sidebar */}
      <div className="hidden md:block shrink-0 sticky top-0 h-screen overflow-y-auto">
        <AppSidebar />
      </div>

      {/* Mobile Sidebar Sheet */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          className="w-[min(240px,calc(100vw-1rem))] max-w-[calc(100vw-1rem)] overflow-y-auto p-0 border-r border-border"
        >
          <AppSidebar onNavigate={() => setMobileNavOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Main App Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <TopBar />
        <main className="min-w-0 flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">
          <div className={isWide ? "mx-auto w-full max-w-[1680px]" : "mx-auto max-w-7xl"}>
            {children}
          </div>
        </main>
      </div>

      {/* Global Modals and Drawers */}
      <GlobalSearchDialog />
      <TaskDrawer />
      <CreateModals />
    </div>
  );
}
