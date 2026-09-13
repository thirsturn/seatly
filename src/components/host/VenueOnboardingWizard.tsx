"use client";

import { useState, useTransition } from "react";
import { createVenueOnboarding } from "@/app/actions/venue-onboarding";
import Link from "next/link";
import { 
  Store, 
  Clock, 
  MapPin, 
  Layers, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  ArrowLeft, 
  Sparkles,
  ShieldCheck,
  LayoutGrid
} from "lucide-react";

export default function VenueOnboardingWizard() {
  const [step, setStep] = useState<number>(1);
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdVenue, setCreatedVenue] = useState<{ id: string; name: string; slug: string } | null>(null);

  // Form State
  const [name, setName] = useState("");
  const [cuisine, setCuisine] = useState("Specialty Coffee & Bakery");
  const [city, setCity] = useState("Seattle");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");

  const [openTime, setOpenTime] = useState("08:00");
  const [closeTime, setCloseTime] = useState("22:00");
  const [slotDuration, setSlotDuration] = useState(90);

  const [selectedZones, setSelectedZones] = useState<string[]>([
    "Main Dining Room",
    "Outdoor Patio",
  ]);

  const availableZoneOptions = [
    { name: "Main Dining Room", desc: "Central cozy tables and booths" },
    { name: "Outdoor Patio", desc: "Open-air garden terrace with umbrella tables" },
    { name: "Rooftop Lounge", desc: "Elevated skyline views and cocktail high-tops" },
    { name: "Bar Counter", desc: "Fast seating for singles and duos" },
  ];

  const toggleZone = (zoneName: string) => {
    setSelectedZones((prev) =>
      prev.includes(zoneName)
        ? prev.filter((z) => z !== zoneName)
        : [...prev, zoneName]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    startTransition(async () => {
      const res = await createVenueOnboarding({
        name,
        cuisine,
        city,
        address,
        description,
        photoUrl,
        openTime,
        closeTime,
        slotDurationMinutes: slotDuration,
        selectedZones,
      });

      if (res.success && res.restaurant) {
        setCreatedVenue({
          id: res.restaurant.id,
          name: res.restaurant.name,
          slug: res.restaurant.slug,
        });
      } else {
        setErrorMsg(res.error || "Failed to complete onboarding.");
      }
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      
      {/* 1. Progress Stepper */}
      {!createdVenue && (
        <div className="p-4 rounded-2xl bg-neutral-950/80 border border-neutral-800 flex items-center justify-between">
          {[
            { num: 1, title: "Venue Profile" },
            { num: 2, title: "Dining Shifts" },
            { num: 3, title: "Seating Zones" },
          ].map((s) => {
            const isActive = step === s.num;
            const isCompleted = step > s.num;
            return (
              <div key={s.num} className="flex items-center gap-2.5">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    isActive
                      ? "bg-tangerine-500 text-black shadow-md shadow-tangerine-500/20 scale-105"
                      : isCompleted
                      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                      : "bg-neutral-900 text-neutral-500 border border-neutral-800"
                  }`}
                >
                  {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : s.num}
                </div>
                <span
                  className={`text-xs font-semibold hidden sm:inline ${
                    isActive ? "text-white font-bold" : "text-neutral-500"
                  }`}
                >
                  {s.title}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Error Banner */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 2. Success Celebration Screen */}
      {createdVenue ? (
        <div className="p-8 sm:p-12 rounded-3xl bg-neutral-950 border border-neutral-800 text-center space-y-6 shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10 animate-bounce">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <span className="px-3 py-1 rounded-full bg-tangerine-500/10 border border-tangerine-500/30 text-tangerine-400 text-xs font-bold uppercase tracking-wider">
              Status: Pending Approval
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              {createdVenue.name} is Registered!
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
              Your venue has been submitted to the Super Admin Moderation Queue. Once approved, it will be published live to the public Diner Explore Feed.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto pt-4">
            <Link
              href="/host/dashboard"
              className="py-3 px-4 rounded-xl bg-tangerine-500 hover:bg-tangerine-400 text-black text-xs font-extrabold flex items-center justify-center gap-2 shadow-md shadow-tangerine-500/20"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Go to Host Floorboard</span>
            </Link>
            <Link
              href="/admin"
              className="py-3 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 text-xs font-bold flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-blue-400" />
              <span>Review in Admin Queue</span>
            </Link>
          </div>
        </div>
      ) : (
        /* 3. The 3-Step Wizard Form */
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 rounded-3xl bg-neutral-950/80 border border-neutral-800 space-y-6 shadow-2xl">
          
          {/* STEP 1: Profile & Branding */}
          {step === 1 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div className="border-b border-neutral-800 pb-3">
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <Store className="w-5 h-5 text-tangerine-400" />
                  <span>Step 1: Restaurant Profile & Atmosphere</span>
                </h3>
                <p className="text-xs text-neutral-400">Tell diners about your culinary concept and location.</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-neutral-300 block mb-1">Restaurant Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. The Copper Bistro & Roastery"
                    className="w-full px-4 py-3 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-neutral-300 block mb-1">Cuisine / Concept *</label>
                    <input
                      type="text"
                      required
                      value={cuisine}
                      onChange={(e) => setCuisine(e.target.value)}
                      placeholder="e.g. Specialty Coffee, Italian, French"
                      className="w-full px-4 py-3 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-300 block mb-1">City *</label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Seattle, San Francisco"
                      className="w-full px-4 py-3 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-300 block mb-1">Street Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. 512 Pine Street, Downtown"
                    className="w-full px-4 py-3 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-300 block mb-1">Bio / Story</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe your dining atmosphere, seasonal ingredients, or signature dishes..."
                    className="w-full px-4 py-3 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500 leading-relaxed"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-300 block mb-1">Cover Photo Image URL (Optional)</label>
                  <input
                    type="url"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="https://images.unsplash.com/..."
                    className="w-full px-4 py-3 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3">
                <button
                  type="button"
                  disabled={!name.trim() || !cuisine.trim() || !city.trim()}
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 rounded-xl bg-tangerine-500 hover:bg-tangerine-400 text-black text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-tangerine-500/20 disabled:opacity-50"
                >
                  <span>Next: Dining Shifts</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Shifts & Hours */}
          {step === 2 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div className="border-b border-neutral-800 pb-3">
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <Clock className="w-5 h-5 text-blue-400" />
                  <span>Step 2: Operating Shifts & Turn Durations</span>
                </h3>
                <p className="text-xs text-neutral-400">Establish your dining hours and reservation time limits.</p>
              </div>

              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-neutral-300 block mb-1">Opening Time</label>
                    <input
                      type="time"
                      value={openTime}
                      onChange={(e) => setOpenTime(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs font-semibold focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-neutral-300 block mb-1">Closing Time</label>
                    <input
                      type="time"
                      value={closeTime}
                      onChange={(e) => setCloseTime(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs font-semibold focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-300 block mb-2">Default Dining Slot Duration</label>
                  <div className="grid grid-cols-3 gap-3">
                    {[60, 90, 120].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setSlotDuration(mins)}
                        className={`py-3 rounded-xl border text-xs font-bold transition-all ${
                          slotDuration === mins
                            ? "bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-500/20"
                            : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white"
                        }`}
                      >
                        {mins} minutes
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-neutral-500 mt-2 block">
                    Tables are automatically reserved for this duration before releasing for the next seating.
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 rounded-xl bg-neutral-900 text-neutral-400 hover:text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-blue-500/20"
                >
                  <span>Next: Seating Zones</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Initial Seating Zones */}
          {step === 3 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div className="border-b border-neutral-800 pb-3">
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <Layers className="w-5 h-5 text-tangerine-400" />
                  <span>Step 3: Choose Seating Atmospheres</span>
                </h3>
                <p className="text-xs text-neutral-400">Select which dining areas you want to offer to guests.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {availableZoneOptions.map((opt) => {
                  const isChecked = selectedZones.includes(opt.name);
                  return (
                    <div
                      key={opt.name}
                      onClick={() => toggleZone(opt.name)}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                        isChecked
                          ? "bg-tangerine-500/10 border-tangerine-500/50 shadow-md shadow-tangerine-500/5"
                          : "bg-neutral-900/60 border-neutral-800 hover:border-neutral-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}} // handled by parent div
                        className="mt-1 accent-tangerine-500 w-4 h-4 rounded cursor-pointer"
                      />
                      <div>
                        <h4 className="font-bold text-white text-xs">{opt.name}</h4>
                        <p className="text-[11px] text-neutral-400 mt-0.5">{opt.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800/80 text-xs text-neutral-400 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-tangerine-400 flex-shrink-0" />
                <span>We will automatically generate starter tables for each zone, which you can customize later in your Floor Builder!</span>
              </div>

              <div className="flex items-center justify-between pt-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2.5 rounded-xl bg-neutral-900 text-neutral-400 hover:text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  disabled={isPending || selectedZones.length === 0}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-xs font-black flex items-center gap-2 shadow-lg shadow-tangerine-500/20 disabled:opacity-50"
                >
                  {isPending ? "Submitting Registration..." : "Submit Venue for Approval"}
                </button>
              </div>
            </div>
          )}

        </form>
      )}

    </div>
  );
}