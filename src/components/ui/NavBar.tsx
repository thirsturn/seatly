"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useTransition } from "react";
import { 
  Ticket,
  Menu, 
  X, 
  Compass,
  LogOut,
  ChevronDown,
  ShieldCheck,
  Store,
  PlusCircle
} from "lucide-react";
import ThemeToggle from "@/components/theme/ThemeToggle";
import LocationBadge from "@/components/ui/LocationBadge";
import AuthModal from "@/components/auth/AuthModal";
import NotificationBell from "@/components/ui/NotificationBell";
import { getCurrentUser, logoutUser } from "@/app/actions/auth";
import type { SessionPayload } from "@/lib/jwt";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth states
  const [user, setUser] = useState<SessionPayload | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"signin" | "signup">("signin");
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [isLoggingOut, startLogout] = useTransition();

  // Load session on mount & route change
  const refreshUser = async () => {
    try {
      const active = await getCurrentUser();
      setUser(active);
    } catch {
      setUser(null);
    }
  };

  useEffect(() => {
    refreshUser();
  }, [pathname]);

  const handleLogout = () => {
    startLogout(async () => {
      await logoutUser();
      setUser(null);
      setUserDropdownOpen(false);
      router.push("/");
      router.refresh();
    });
  };

  // Helper to determine active link styling
  const isActive = (path: string) => {
    if (path === "/") return pathname === "/";
    return pathname.startsWith(path);
  };

  return (
    <>
      <header className="sticky top-0 z-50 w-full bg-black/80 backdrop-blur-md border-b border-neutral-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Left: Brand Logo & City Badge */}
          <div className="flex items-center gap-4 sm:gap-6">
            <Link
              href={
                user?.role === "HOST"
                  ? "/host/dashboard"
                  : user?.role === "ADMIN"
                  ? "/admin"
                  : user?.role === "MANAGER"
                  ? "/manager/dashboard"
                  : "/"
              }
              className="flex items-center gap-2 group"
            >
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
            {(!user || user.role === "GUEST") && (
              <>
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
              </>
            )}

            {user?.role === "HOST" && (
              <>
                <Link
                  href="/host/dashboard"
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    isActive("/host/dashboard")
                      ? "bg-tangerine-500/10 text-tangerine-400 border border-tangerine-500/20"
                      : "text-neutral-400 hover:text-white hover:bg-neutral-900"
                  }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  Host Portfolio
                </Link>
                <Link
                  href="/host/tables"
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    isActive("/host/tables")
                      ? "bg-tangerine-500/10 text-tangerine-400 border border-tangerine-500/20"
                      : "text-neutral-400 hover:text-white hover:bg-neutral-900"
                  }`}
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Tables & Zones
                </Link>
              </>
            )}

            {user?.role === "MANAGER" && (
              <Link
                href="/manager/dashboard"
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  isActive("/manager/dashboard")
                    ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                    : "text-neutral-400 hover:text-white hover:bg-neutral-900"
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                Manager Dashboard
              </Link>
            )}

            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  isActive("/admin")
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    : "text-neutral-400 hover:text-white hover:bg-neutral-900"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Super Admin Panel
              </Link>
            )}
          </nav>

          {/* Right: Auth User / Sign In & Theme Toggle (Desktop) */}
          <div className="hidden md:flex items-center gap-3">

            {user && <NotificationBell/>}

            <ThemeToggle />

            {/* User Session Profile / Sign In Button */}
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-neutral-900/90 hover:bg-neutral-800 border border-neutral-800 text-xs font-semibold text-neutral-200 transition-colors"
                >
                  <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-tangerine-500 to-amber-500 text-black font-black text-[10px] flex items-center justify-center">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="max-w-[100px] truncate">{user.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                      user.role === "ADMIN"
                        ? "bg-emerald-500/20 text-emerald-400"
                        : user.role === "HOST"
                        ? "bg-tangerine-500/20 text-tangerine-400"
                        : user.role === "MANAGER"
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-blue-500/20 text-blue-400"
                    }`}
                  >
                    {user.role}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
                </button>

                {/* Dropdown Menu */}
                {userDropdownOpen && (
                  <div
                    onMouseLeave={() => setUserDropdownOpen(false)}
                    className="absolute right-0 mt-2 w-56 rounded-2xl bg-neutral-950 border border-neutral-800 p-2 shadow-2xl shadow-black/80 space-y-1 animate-in fade-in zoom-in-95 duration-150 z-50"
                  >
                    <div className="px-3 py-2 border-b border-neutral-850">
                      <div className="text-xs font-bold text-white truncate">{user.name}</div>
                      <div className="text-[11px] text-neutral-500 truncate">{user.email}</div>
                    </div>

                    {user.role === "ADMIN" && (
                      <Link
                        href="/admin"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-300 hover:text-white hover:bg-neutral-900 transition-colors"
                      >
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                        <span>Super Admin Panel</span>
                      </Link>
                    )}

                    {user.role === "HOST" && (
                      <>
                        <Link
                          href="/host/dashboard"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-300 hover:text-white hover:bg-neutral-900 transition-colors"
                        >
                          <Store className="w-4 h-4 text-tangerine-400" />
                          <span>Host Portfolio</span>
                        </Link>
                        <Link
                          href="/host/onboarding"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-tangerine-400 hover:text-tangerine-300 hover:bg-neutral-900 transition-colors"
                        >
                          <PlusCircle className="w-4 h-4 text-tangerine-400" />
                          <span>+ Register Restaurant</span>
                        </Link>
                      </>
                    )}

                    {user.role === "MANAGER" && (
                      <Link
                        href="/manager/dashboard"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-300 hover:text-white hover:bg-neutral-900 transition-colors"
                      >
                        <Store className="w-4 h-4 text-amber-400" />
                        <span>Manager Dashboard</span>
                      </Link>
                    )}

                    <Link
                      href="/bookings"
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-300 hover:text-white hover:bg-neutral-900 transition-colors"
                    >
                      <Ticket className="w-4 h-4 text-blue-400" />
                      <span>My Table Passes</span>
                    </Link>

                    <div className="pt-1 border-t border-neutral-850">
                      <button
                        type="button"
                        disabled={isLoggingOut}
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10 transition-colors text-left"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{isLoggingOut ? "Signing out..." : "Sign Out"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalTab("signin");
                    setAuthModalOpen(true);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-xs font-black tracking-wide shadow-md shadow-tangerine-500/20 active:scale-95 transition-all"
                >
                  Sign In
                </button>
              </div>
            )}
          </div>

          {/* Mobile Action Controls: Notification Bell, Theme Toggle & Hamburger */}
          <div className="flex md:hidden items-center gap-2">
            {user && <NotificationBell />}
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
            
            {/* Mobile Auth Header */}
            {user ? (
              <div className="p-3.5 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-tangerine-500 to-amber-500 text-black font-black text-xs flex items-center justify-center">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">{user.name}</div>
                    <div className="text-[10px] text-neutral-400">{user.email}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/10 text-xs font-semibold flex items-center gap-1"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModalTab("signin");
                    setAuthModalOpen(true);
                  }}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 text-black text-xs font-black text-center shadow-md shadow-tangerine-500/20"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModalTab("signup");
                    setAuthModalOpen(true);
                  }}
                  className="py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-200 text-xs font-bold text-center"
                >
                  Create Account
                </button>
              </div>
            )}

            <div className="space-y-1 pt-2 border-t border-neutral-800/80">
              {(!user || user.role === "GUEST") && (
                <>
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
                </>
              )}
              {user?.role === "HOST" && (
                <>
                  <Link
                    href="/host/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold text-neutral-200 hover:bg-neutral-900"
                  >
                    <Store className="w-4 h-4 text-amber-400" />
                    Host Portfolio
                  </Link>
                  <Link
                    href="/host/tables"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold text-neutral-200 hover:bg-neutral-900"
                  >
                    <PlusCircle className="w-4 h-4 text-tangerine-400" />
                    Tables & Zones
                  </Link>
                  <Link
                    href="/host/onboarding"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold text-tangerine-400 hover:bg-neutral-900"
                  >
                    <PlusCircle className="w-4 h-4 text-tangerine-400" />
                    + Register Restaurant
                  </Link>
                </>
              )}
              {user?.role === "MANAGER" && (
                <Link
                  href="/manager/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold text-neutral-200 hover:bg-neutral-900"
                >
                  <Store className="w-4 h-4 text-amber-400" />
                  Manager Dashboard
                </Link>
              )}
              {user?.role === "ADMIN" && (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold text-neutral-200 hover:bg-neutral-900"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Super Admin Panel
                </Link>
              )}
            </div>

            {/* Location in mobile drawer */}
            <div className="pt-2 border-t border-neutral-800/80">
              <LocationBadge isMobile={true} />
            </div>

            {/* Theme switcher option */}
            <div className="pt-2 border-t border-neutral-800/80">
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-neutral-900/60 border border-neutral-800">
                <span className="text-xs font-semibold text-neutral-300">Appearance</span>
                <ThemeToggle showLabel={true} />
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Global Auth Dialog */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultTab={authModalTab}
        onSuccess={refreshUser}
      />
    </>
  );
}