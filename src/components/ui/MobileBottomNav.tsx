"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Ticket, Store, ShieldCheck } from "lucide-react";

import { useState, useEffect } from "react";
import { getCurrentUser } from "@/app/actions/auth";
import NotificationBell from "@/components/ui/NotificationBell";

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: (pathname: string) => boolean;
  activeColor: string;
  activeBg: string;
  activeBorder: string;
  indicatorColor: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    name: "Explore",
    href: "/",
    icon: Compass,
    isActive: (pathname: string) => pathname === "/" || pathname.startsWith("/venue"),
    activeColor: "text-blue-400",
    activeBg: "bg-blue-500/10",
    activeBorder: "border-blue-500/25",
    indicatorColor: "bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]",
  },
  {
    name: "Passes",
    href: "/bookings",
    icon: Ticket,
    isActive: (pathname: string) => pathname.startsWith("/bookings"),
    activeColor: "text-tangerine-400",
    activeBg: "bg-tangerine-500/10",
    activeBorder: "border-tangerine-500/25",
    indicatorColor: "bg-tangerine-400 shadow-[0_0_8px_rgba(255,122,0,0.8)]",
  },
  {
    name: "Host Floor",
    href: "/host/dashboard",
    icon: Store,
    isActive: (pathname: string) => pathname.startsWith("/host"),
    activeColor: "text-amber-400",
    activeBg: "bg-amber-500/10",
    activeBorder: "border-amber-500/25",
    indicatorColor: "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]",
  },
  {
    name: "Admin",
    href: "/admin",
    icon: ShieldCheck,
    isActive: (pathname: string) => pathname.startsWith("/admin"),
    activeColor: "text-emerald-400",
    activeBg: "bg-emerald-500/10",
    activeBorder: "border-emerald-500/25",
    indicatorColor: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]",
  },
];

export default function MobileBottomNav() {
  const pathname = usePathname();
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    getCurrentUser()
      .then((u) => setRole(u?.role || null))
      .catch(() => setRole(null));
  }, [pathname]);

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (item.name === "Host Floor") return role === "HOST";
    if (item.name === "Admin") return role === "ADMIN";
    return true;
  });

  return (
    <div className="md:hidden fixed bottom-2 sm:bottom-3 inset-x-0 z-40 px-2 sm:px-4 pointer-events-none">
      <nav
        aria-label="Mobile Navigation Dock"
        className="pointer-events-auto w-full max-w-sm mx-auto bg-neutral-950/90 backdrop-blur-xl border border-neutral-800/90 rounded-2xl shadow-2xl shadow-black/80 p-1 flex items-center justify-between transition-all"
      >
        {visibleItems.map((item) => {
          const active = item.isActive(pathname);
          const Icon = item.icon;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`relative flex-1 flex flex-col items-center justify-center py-1.5 px-1 sm:px-2 rounded-xl transition-all duration-200 active:scale-95 ${
                active
                  ? `${item.activeColor} ${item.activeBg} ${item.activeBorder} border font-semibold`
                  : "text-neutral-400 hover:text-neutral-200 font-medium"
              }`}
            >
              <div className="relative">
                <Icon className={`w-4 sm:w-5 h-4 sm:h-5 transition-transform duration-200 ${active ? "scale-105" : ""}`} />
                {active && (
                  <span
                    className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full ${item.indicatorColor}`}
                  />
                )}
              </div>
              <span className={`text-[10px] tracking-tight mt-0.5 truncate max-w-full ${active ? "font-bold" : "font-medium"}`}>
                {item.name}
              </span>
            </Link>
          );
        })}
        {role && (
            <div className="flex-1 flex flex-col items-center justify-center py-1">
              <NotificationBell />
            </div>
          )}
        </nav>
    </div>
  );
}
