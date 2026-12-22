"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Bell, Building2, ChevronLeft, ChevronRight, Crown, LayoutDashboard,
  LogOut, Menu, MessageSquare, Megaphone, Users, Wallet, X,
} from "lucide-react";
import GlobalNotificationBell from "@/components/GlobalNotificationBell";
import { createClient } from "@/lib/supabase/client";

type DashboardRole = "chairman" | "admin" | "agent" | "member";

type DashboardShellProps = {
  role: DashboardRole;
  userName?: string | null;
  children: ReactNode;
};

const navigation: Record<DashboardRole, { label: string; href: string; icon: typeof LayoutDashboard }[]> = {
  chairman: [
    { label: "Overview", href: "/chairman", icon: LayoutDashboard },
    { label: "Leadership team", href: "/chairman/leadership", icon: Crown },
    { label: "Transactions", href: "/transactions", icon: Wallet },
    { label: "Community Pulse", href: "/community", icon: Users },
    { label: "Announcements", href: "/community/announcements", icon: Megaphone },
    { label: "Messages", href: "/messages", icon: MessageSquare },
    { label: "Notifications", href: "/notifications", icon: Bell },
    { label: "Wallet", href: "/wallet", icon: Wallet },
  ],
  admin: [
    { label: "Overview", href: "/admin", icon: LayoutDashboard },
    { label: "Communities", href: "/communities", icon: Building2 },
    { label: "Wallet Management", href: "/admin/wallet", icon: Wallet },
    { label: "Messages", href: "/messages", icon: MessageSquare },
    { label: "Notifications", href: "/notifications", icon: Bell },
  ],
  agent: [
    { label: "Overview", href: "/agent", icon: LayoutDashboard },
    { label: "My properties", href: "/my-properties", icon: Building2 },
    { label: "Transactions", href: "/transactions", icon: Wallet },
    { label: "Wallet", href: "/wallet", icon: Wallet },
    { label: "Messages", href: "/messages", icon: MessageSquare },
    { label: "Notifications", href: "/notifications", icon: Bell },
  ],
  member: [
    { label: "Overview", href: "/account", icon: LayoutDashboard },
    { label: "My community", href: "/community", icon: Users },
    { label: "Transactions", href: "/transactions", icon: Wallet },
    { label: "Wallet", href: "/wallet", icon: Wallet },
    { label: "Announcements", href: "/community/announcements", icon: Megaphone },
    { label: "Messages", href: "/messages", icon: MessageSquare },
    { label: "Notifications", href: "/notifications", icon: Bell },
  ],
};

const roleLabels: Record<DashboardRole, string> = {
  chairman: "Chairman workspace",
  admin: "Administration",
  agent: "Agent workspace",
  member: "Member workspace",
};

export default function DashboardShell({ role, userName, children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [supabase] = useState(() => createClient());

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  const items = navigation[role];

  return (
    <div className="min-h-screen bg-[#f4f7f5] text-[#17352c]">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
        />
      )}

      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col border-r border-[#e0e9e3] bg-white transition-all duration-200 lg:translate-x-0 ${collapsed ? "lg:w-[84px]" : ""} ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className={`relative flex h-[156px] shrink-0 flex-col items-center justify-center gap-1 border-b border-[#edf1ee] px-3 py-3 ${collapsed ? "lg:h-[104px]" : ""}`}>
          <Link href="/" aria-label="SPATDEL home" className="flex min-w-0 flex-col items-center justify-center gap-1 text-center">
            <Image
              src="/spatdel.png"
              alt="SPATDEL"
              width={112}
              height={112}
              priority
              className={`h-24 w-24 shrink-0 object-contain ${collapsed ? "lg:h-14 lg:w-14" : ""}`}
            />
            <span className={`text-sm font-semibold tracking-tight text-[#365247] ${collapsed ? "lg:hidden" : ""}`}>
              Your community, connected
            </span>
          </Link>
          <button type="button" onClick={() => setMobileOpen(false)} className="absolute right-3 top-3 rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Close menu"><X size={19}/></button>
          <button type="button" onClick={() => setCollapsed((value) => !value)} className="absolute right-3 top-3 hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:inline-flex" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? <ChevronRight size={18}/> : <ChevronLeft size={18}/>}</button>
        </div>

        <div className={`px-5 pb-3 pt-6 ${collapsed ? "lg:hidden" : ""}`}>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#96a29a]">Workspace</p>
          <p className="mt-1 truncate text-sm font-bold text-[#365247]">{roleLabels[role]}</p>
        </div>

        <nav aria-label="Dashboard navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {items.map(({ label, href, icon: Icon }) => {
            const active = pathname === href || (label !== "Overview" && href !== "/community" && pathname.startsWith(href + "/"));
            return (
              <Link
                key={href}
                href={href}
                title={collapsed ? label : undefined}
                aria-current={active ? "page" : undefined}
                className={`group flex items-center gap-3 rounded-xl border border-transparent px-3 py-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087b62] focus-visible:ring-offset-2 ${active ? "border-[#d5e9dc] bg-[#eaf4ee] text-[#087b62] hover:border-[#c6e1d0] hover:bg-[#e0f0e6] hover:text-[#066b55]" : "text-[#607168] hover:border-[#e7eee9] hover:bg-[#f5f8f6] hover:text-[#17352c]"}`}
              >
                <Icon size={19} className="shrink-0"/>
                <span className={collapsed ? "lg:hidden" : ""}>{label}</span>
                {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#087b62]"/>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#edf1ee] p-3">
          <div className={`mb-3 flex items-center gap-3 rounded-xl bg-[#f6f9f7] p-3 ${collapsed ? "lg:justify-center lg:px-1" : ""}`}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#dceee3] text-sm font-black text-[#087b62]">{(userName?.trim()?.[0] || "S").toUpperCase()}</div>
            <div className={`min-w-0 flex-1 ${collapsed ? "lg:hidden" : ""}`}>
              <p className="truncate text-xs font-bold text-[#29483b]">{userName?.trim() || "SPATDEL account"}</p>
              <p className="truncate text-[10px] text-[#829087]">{roleLabels[role]}</p>
            </div>
          </div>
          <button type="button" onClick={() => void signOut()} title={collapsed ? "Sign out" : undefined} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-[#6b7971] transition hover:bg-rose-50 hover:text-rose-700 ${collapsed ? "lg:justify-center" : ""}`}>
            <LogOut size={18} className="shrink-0"/><span className={collapsed ? "lg:hidden" : ""}>Sign out</span>
          </button>
        </div>
      </aside>

      <div className={`min-h-screen transition-[padding] duration-200 ${collapsed ? "lg:pl-[84px]" : "lg:pl-[268px]"}`}>
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between gap-4 border-b border-[#e0e9e3] bg-white/95 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setMobileOpen(true)} className="rounded-xl border border-[#e0e9e3] p-2.5 text-[#365247] hover:bg-[#f5f8f6] lg:hidden" aria-label="Open navigation"><Menu size={19}/></button>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-[#17352c]">{roleLabels[role]}</p>
              <p className="hidden truncate text-xs text-[#829087] sm:block">Manage your SPATDEL activities in one place</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <GlobalNotificationBell/>
            <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-[#eaf4ee] text-sm font-black text-[#087b62] sm:flex">{(userName?.trim()?.[0] || "S").toUpperCase()}</div>
          </div>
        </header>
        <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</div>
      </div>
    </div>
  );
}
