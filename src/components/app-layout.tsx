import type { ReactNode } from "react";
import { AppSidebar } from "./app-sidebar";
import { TopBar } from "./top-bar";
import { GlobalSearchDialog } from "./modals/global-search-dialog";
import { TaskDrawer } from "./modals/task-drawer";
import { CreateModals } from "./modals/create-modals";
import { useUI } from "./ui-context";
import { Sheet, SheetContent } from "@/components/ui/sheet";

export function AppLayout({ children }: { children: ReactNode }) {
  const { mobileNavOpen, setMobileNavOpen } = useUI();

  return (
    <div className="flex min-h-screen bg-background text-foreground antialiased selection:bg-accent/20">
      {/* Desktop Sidebar */}
      <div className="hidden md:block shrink-0 sticky top-0 h-screen overflow-y-auto">
        <AppSidebar />
      </div>

      {/* Mobile Sidebar Sheet */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="p-0 w-[240px] border-r border-border">
          <AppSidebar onNavigate={() => setMobileNavOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Main App Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      {/* Global Modals and Drawers */}
      <GlobalSearchDialog />
      <TaskDrawer />
      <CreateModals />
    </div>
  );
}
