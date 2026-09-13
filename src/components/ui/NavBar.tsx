"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { 
    Ticket,
    Menu, 
    X, 
    MapPin, 
    Compass 
} from "lucide-react";
import ThemeToggle from "@/components/theme/ThemeToggle";

import LocationBadge from "@/components/ui/LocationBadge";

export default function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Helper to determine active link styling
  const isActive = (path: string) => {
    if (path === "/") return pathname === "/";
    return pathname.startsWith(path);
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-black/80 backdrop-blur-md border-b border-neutral-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        
        {/* Left: Brand Logo & City Badge */}
        <div className="flex items-center gap-4 sm:gap-6">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg bg-neutral-900/80 border border-neutral-800/80 flex items-center justify-center p-1 group-hover:border-neutral-700 transition-all">
              <svg 
                className="w-5 h-5 transition-transform duration-200 group-hover:scale-105" 
                viewBox="0 0 32 32" 
                fill="none" 
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <linearGradient id="seatly-navbar-s" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FF6B35" />
                    <stop offset="100%" stopColor="#2563EB" />
                  </linearGradient>
                </defs>
                <path
                  d="M22 9C22 6.23858 19.7614 4 17 4H12C8.68629 4 6 6.68629 6 10C6 13.3137 8.68629 16 12 16H20C23.3137 16 26 18.6863 26 22C26 25.3137 23.3137 28 20 28H15C12.2386 28 10 25.7614 10 23"
                  stroke="url(#seatly-navbar-s)"
                  strokeWidth="4.8"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <span className="text-xl font-black tracking-tight bg-gradient-to-r from-blue-600 via-sky-600 to-tangerine-500 dark:from-blue-400 dark:via-sky-300 dark:to-tangerine-500 bg-clip-text text-transparent">
              Seatly
            </span>
          </Link>

          {/* Dynamic User Location Badge (Desktop) */}
          <div className="hidden md:inline-flex">
            <LocationBadge />
          </div>
        </div>

        {/* Center: Main Nav Links */}
        <nav className="hidden md:flex items-center gap-1">
          <Link
            href="/"
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              isActive("/")
                ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                : "text-neutral-400 hover:text-white hover:bg-neutral-900"
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Explore
          </Link>
          <Link
            href="/bookings"
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              isActive("/bookings")
                ? "bg-tangerine-500/10 text-tangerine-400 border border-tangerine-500/20"
                : "text-neutral-400 hover:text-white hover:bg-neutral-900"
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            My Passes
          </Link>
        </nav>

        {/* Right: Role Switcher & Theme Toggle (Desktop) */}
        <div className="hidden md:flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-900/60 border border-neutral-800 text-xs">
            <Link
              href="/"
              className={`px-2.5 py-1 rounded-lg transition-colors font-medium ${
                pathname === "/" || pathname.startsWith("/venue")
                  ? "bg-neutral-800 text-white shadow-sm"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Diner
            </Link>
            <Link
              href="/host/dashboard"
              className={`px-2.5 py-1 rounded-lg transition-colors font-medium ${
                pathname.startsWith("/host")
                  ? "bg-tangerine-500/20 text-tangerine-400 shadow-sm"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Host
            </Link>
            <Link
              href="/admin"
              className={`px-2.5 py-1 rounded-lg transition-colors font-medium ${
                pathname.startsWith("/admin")
                  ? "bg-emerald-500/20 text-emerald-400 shadow-sm"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Admin
            </Link>
          </div>

          <ThemeToggle />
        </div>

        {/* Mobile Action Controls: Theme Toggle & Hamburger */}
        <div className="flex md:hidden items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden px-4 pt-2 pb-6 bg-black/95 border-b border-neutral-800 space-y-4">
          <div className="space-y-1 pt-2">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold text-neutral-200 hover:bg-neutral-900"
            >
              <Compass className="w-4 h-4 text-blue-400" />
              Explore Venues
            </Link>
            <Link
              href="/bookings"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold text-neutral-200 hover:bg-neutral-900"
            >
              <Ticket className="w-4 h-4 text-tangerine-400" />
              My Booking Passes
            </Link>
          </div>

          {/* Location in mobile drawer */}
          <div className="pt-2 border-t border-neutral-800/80">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-neutral-900/60 border border-neutral-800">
              <span className="text-xs font-semibold text-neutral-300">Dining City</span>
              <LocationBadge isMobile={true} />
            </div>
          </div>

          {/* Theme switcher option */}
          <div className="pt-2 border-t border-neutral-800/80">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-neutral-900/60 border border-neutral-800">
              <span className="text-xs font-semibold text-neutral-300">Appearance</span>
              <ThemeToggle showLabel={true} />
            </div>
          </div>

          {/* Role Switcher */}
          <div className="pt-2 border-t border-neutral-800/80">
            <div className="text-[11px] uppercase tracking-wider text-neutral-500 font-semibold px-3 mb-2">
              Role Switcher
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className={`text-center py-2 rounded-lg text-xs font-medium border ${
                  pathname === "/" || pathname.startsWith("/venue")
                    ? "bg-neutral-800 text-white border-neutral-700"
                    : "bg-neutral-900 text-neutral-300 border border-neutral-800"
                }`}
              >
                Diner
              </Link>
              <Link
                href="/host/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className={`text-center py-2 rounded-lg text-xs font-medium border ${
                  pathname.startsWith("/host")
                    ? "bg-tangerine-500/20 text-tangerine-400 border-tangerine-500/40"
                    : "bg-neutral-900 text-neutral-300 border border-neutral-800"
                }`}
              >
                Host
              </Link>
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className={`text-center py-2 rounded-lg text-xs font-medium border ${
                  pathname.startsWith("/admin")
                    ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                    : "bg-neutral-900 text-neutral-300 border border-neutral-800"
                }`}
              >
                Admin
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}