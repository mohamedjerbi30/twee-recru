'use client';

import PublicNavbar from '@/components/PublicNavbar';
import Footer from '@/components/Footer';
import { usePathname } from 'next/navigation';

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isInterviewRoute = pathname?.startsWith('/interview/');

  return (
    <div className="flex flex-col min-h-screen">
      {!isInterviewRoute && <PublicNavbar />}
      <main className="grow">{children}</main>
      {!isInterviewRoute && <Footer />}
    </div>
  );
}
