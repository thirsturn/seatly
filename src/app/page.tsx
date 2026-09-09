import Link from "next/link";
import { UtensilsCrossed, Store, ShieldCheck, QrCode, Smartphone, Database, Zap } from "lucide-react";

export default function Home() {
  return (
    <main className="flex-1 flex flex-col items-center justify-center px-4 py-12 bg-gradient-to-b from-neutral-950 via-neutral-900 to-black text-neutral-100">
      <div className="max-w-4xl w-full text-center space-y-8">
        {/* Brand Header */}
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-medium tracking-wide uppercase">
            <Zap className="w-3.5 h-3.5" /> Next.js 15 App Router & Prisma ORM Ready
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white">
            🍽️ <span className="bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 bg-clip-text text-transparent">Seatly</span> (TableStay)
          </h1>
          <p className="text-lg sm:text-xl text-neutral-400 max-w-2xl mx-auto leading-relaxed">
            The Airbnb-style restaurant & cafe table booking Progressive Web App. Discover curated dining vibes, reserve specific table zones, and manage real-time floor occupancy.
          </p>
        </div>

        {/* Portal Role Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left pt-4">
          {/* Diner PWA */}
          <div className="group relative p-6 rounded-2xl bg-neutral-900/60 border border-neutral-800 hover:border-amber-500/40 transition-all duration-200 hover:shadow-xl hover:shadow-amber-500/5">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
              <UtensilsCrossed className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">Guest / Diner PWA</h3>
            <p className="text-sm text-neutral-400 mb-4 leading-relaxed">
              Explore feed with vibe filters, live slot allocation, and scannable offline QR booking passes.
            </p>
            <Link
              href="/"
              className="inline-flex items-center text-xs font-medium text-amber-400 group-hover:underline"
            >
              Route: / (Explore feed) &rarr;
            </Link>
          </div>

          {/* Host Portal */}
          <div className="group relative p-6 rounded-2xl bg-neutral-900/60 border border-neutral-800 hover:border-orange-500/40 transition-all duration-200 hover:shadow-xl hover:shadow-orange-500/5">
            <div className="w-12 h-12 rounded-xl bg-orange-500/10 text-orange-400 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
              <Store className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">Host Portal</h3>
            <p className="text-sm text-neutral-400 mb-4 leading-relaxed">
              Venue onboarding wizard, custom floor & table zone builder, and live reservation floorboard with QR check-in.
            </p>
            <Link
              href="/host/dashboard"
              className="inline-flex items-center text-xs font-medium text-orange-400 group-hover:underline"
            >
              Route: /host/dashboard &rarr;
            </Link>
          </div>

          {/* Admin Dashboard */}
          <div className="group relative p-6 rounded-2xl bg-neutral-900/60 border border-neutral-800 hover:border-rose-500/40 transition-all duration-200 hover:shadow-xl hover:shadow-rose-500/5">
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">Super Admin</h3>
            <p className="text-sm text-neutral-400 mb-4 leading-relaxed">
              Venue approval pipeline, marketplace KPI metrics, role switcher, and platform health audit.
            </p>
            <Link
              href="/admin"
              className="inline-flex items-center text-xs font-medium text-rose-400 group-hover:underline"
            >
              Route: /admin &rarr;
            </Link>
          </div>
        </div>

        {/* Tech Stack Specs Banner */}
        <div className="p-6 rounded-2xl bg-neutral-900/30 border border-neutral-800/80 max-w-3xl mx-auto">
          <h4 className="text-xs uppercase tracking-widest text-neutral-400 font-semibold mb-4">
            Tech Stack Architecture & Capabilities
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            <div className="p-3 rounded-xl bg-neutral-900/80 border border-neutral-800">
              <Smartphone className="w-5 h-5 mx-auto text-amber-400 mb-1" />
              <div className="text-xs font-medium text-neutral-200">PWA & Offline</div>
              <div className="text-[11px] text-neutral-500">Dual-Tier Caching</div>
            </div>
            <div className="p-3 rounded-xl bg-neutral-900/80 border border-neutral-800">
              <Database className="w-5 h-5 mx-auto text-orange-400 mb-1" />
              <div className="text-xs font-medium text-neutral-200">Prisma ORM</div>
              <div className="text-[11px] text-neutral-500">Atomic Conflict Locks</div>
            </div>
            <div className="p-3 rounded-xl bg-neutral-900/80 border border-neutral-800">
              <QrCode className="w-5 h-5 mx-auto text-emerald-400 mb-1" />
              <div className="text-xs font-medium text-neutral-200">Dynamic QR</div>
              <div className="text-[11px] text-neutral-500">Instant Check-In</div>
            </div>
            <div className="p-3 rounded-xl bg-neutral-900/80 border border-neutral-800">
              <Zap className="w-5 h-5 mx-auto text-cyan-400 mb-1" />
              <div className="text-xs font-medium text-neutral-200">Tailwind & Icons</div>
              <div className="text-[11px] text-neutral-500">Lucide + Radix</div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
