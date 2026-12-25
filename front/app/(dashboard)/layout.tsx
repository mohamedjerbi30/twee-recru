'use client';

import Sidebar from '@/components/Sidebar';
import DashboardHeader from '@/components/DashboardHeader';
import { SidebarProvider, useSidebar } from '@/context/SidebarContext';

function DashboardLayoutContent({ children }: { children: React.ReactNode }) {
  const { isOpen } = useSidebar();

  return (
    <div className="sidebar-layout">
      <Sidebar />
      <main className={`sidebar-main ${!isOpen ? 'expanded' : ''} transition-all duration-300 ease-in-out`}>
        <DashboardHeader />
        <div className="p-0 md:p-0   overflow-y-auto max-h-[calc(100vh-64px)] scrollbar-hide">
          <div className="max-w-14xl mx-auto space-y-8 animate-fade-in">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <DashboardLayoutContent>{children}</DashboardLayoutContent>
    </SidebarProvider>
  );
}
