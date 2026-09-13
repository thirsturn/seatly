import NavBar from "@/components/ui/NavBar";
import VenueOnboardingWizard from "@/components/host/VenueOnboardingWizard";
import { Store, Sparkles } from "lucide-react";

export default function HostOnboardingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
      <NavBar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-tangerine-500/10 border border-tangerine-500/30 text-tangerine-400 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            Host Partner Onboarding
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            List Your Restaurant on Seatly
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 max-w-lg mx-auto">
            Join the dining marketplace. Configure your shifts, dining atmospheres, and receive instant table reservations.
          </p>
        </div>

        {/* The 3-Step Wizard Component */}
        <VenueOnboardingWizard />
      </main>
    </div>
  );
}