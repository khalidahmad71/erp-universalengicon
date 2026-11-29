'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import CommandPalette from '@/components/CommandPalette';
import BranchSwitcherBar from '@/components/BranchSwitcherBar';

const AUTH_ROUTES = ['/login', '/unauthorized'];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthPage = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (isAuthPage) {
    return <main className="min-h-screen w-full bg-slate-100">{children}</main>;
  }

  return (
    <div className="flex min-h-screen w-full bg-slate-50 text-slate-900">
      <Sidebar />
      <CommandPalette />
      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <BranchSwitcherBar />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}