// let client to pick table for booking

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createReservation } from "@/app/actions/booking";
import { getCurrentUser } from "@/app/actions/auth";
import AuthModal from "@/components/auth/AuthModal";
import { 
  Users, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  Utensils, 
  AlertCircle, 
  ChevronRight,
  Lock 
} from "lucide-react";

interface TableItem {
  id: string;
  label: string;
  minGuests: number;
  maxGuests: number;
}

interface TableZone {
  id: string;
  name: string;
  description: string | null;
  tables: TableItem[];
}

interface BookingFlowProps {
  restaurantId: string;
  restaurantSlug?: string;
  zones: TableZone[];
  slotDurationMinutes: number;
  openingHours?: string;
  currentUser?: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
  } | null;
}

export default function BookingFlow({
  restaurantId,
  restaurantSlug,
  zones,
  slotDurationMinutes,
  openingHours,
  currentUser,
}: BookingFlowProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [user, setUser] = useState(currentUser || null);

  // Generate real dynamic time slots based on database openingHours & slotDurationMinutes
  const timeSlots = (() => {
    try {
      if (openingHours) {
        const parsed = JSON.parse(openingHours);
        const shift = Array.isArray(parsed) && parsed.length > 0 ? parsed[0] : null;
        if (shift && shift.open && shift.close) {
          const [openH, openM] = shift.open.split(":").map(Number);
          const [closeH, closeM] = shift.close.split(":").map(Number);
          const slots: string[] = [];
          let current = openH * 60 + (openM || 0);
          const end = closeH * 60 + (closeM || 0);
          const step = 30; // 30-min intervals

          while (current + (slotDurationMinutes || 60) <= end) {
            const h = Math.floor(current / 60);
            const m = current % 60;
            slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
            current += step;
          }
          if (slots.length > 0) return slots;
        }
      }
    } catch {
      // fallback
    }
    return [
      "12:00", "12:30", "13:00", "13:30",
      "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30"
    ];
  })();

  // Selection states
  const [selectedZoneId, setSelectedZoneId] = useState<string>(zones[0]?.id || "");
  const [guestCount, setGuestCount] = useState<number>(2);
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>(timeSlots[0] || "19:00");
  const [selectedTableId, setSelectedTableId] = useState<string>("");

  // Contact form states
  const [guestName, setGuestName] = useState(currentUser?.name || "");
  const [guestPhone, setGuestPhone] = useState(currentUser?.phone || "");
  const [specialRequests, setSpecialRequests] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Field validation states
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [nameTouched, setNameTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);

  // Filter available tables in the active zone matching guest count
  const activeZone = zones.find((z) => z.id === selectedZoneId);
  const availableTables = activeZone?.tables.filter(
    (t) => t.maxGuests >= guestCount && t.minGuests <= guestCount
  ) || [];

  // Validation functions
  const validateName = (val: string): string | null => {
    const trimmed = val.trim();
    if (!trimmed) {
      return "Full name is required.";
    }
    if (trimmed.length < 2) {
      return "Name must be at least 2 characters.";
    }
    if (trimmed.length > 60) {
      return "Name cannot exceed 60 characters.";
    }
    if (!/^[\p{L}\s\-'.]+$/u.test(trimmed)) {
      return "Name can only contain letters, spaces, hyphens, and apostrophes.";
    }
    return null;
  };

  const validatePhone = (val: string): string | null => {
    const trimmed = val.trim();
    if (!trimmed) {
      return "Phone number is required.";
    }
    const digitsOnly = trimmed.replace(/\D/g, "");
    if (digitsOnly.length < 7) {
      return "Phone number is too short (must have at least 7 digits).";
    }
    if (digitsOnly.length > 15) {
      return "Phone number is too long (maximum 15 digits).";
    }
    if (!/^\+?[0-9\s().-]{7,25}$/.test(trimmed)) {
      return "Invalid phone format. Only digits, +, -, () and spaces are allowed.";
    }
    return null;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Strip out all characters that are not digits or phone symbols (immediately prevents typing letters/strings)
    const sanitized = e.target.value.replace(/[^\d+\s().-]/g, "");
    setGuestPhone(sanitized);
    if (phoneTouched) {
      setPhoneError(validatePhone(sanitized));
    }
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setGuestName(val);
    if (nameTouched) {
      setNameError(validateName(val));
    }
  };

  const handleBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    // Prompt sign in if user is not authenticated
    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    setNameTouched(true);
    setPhoneTouched(true);

    const nErr = validateName(guestName);
    const pErr = validatePhone(guestPhone);
    setNameError(nErr);
    setPhoneError(pErr);

    if (nErr || pErr) {
      setErrorMsg(pErr || nErr || "Please fix validation errors before submitting.");
      return;
    }

    const todayStr = new Date().toISOString().split("T")[0];
    if (selectedDate < todayStr) {
      setErrorMsg("Reservation date cannot be in the past. Please choose today or a future date.");
      return;
    }

    // Auto-pick table if not manually chosen
    const tableToBook = selectedTableId || availableTables[0]?.id;

    if (!tableToBook) {
      setErrorMsg("No suitable table found for this party size in this zone. Please select another zone or party size.");
      return;
    }

    startTransition(async () => {
      const res = await createReservation({
        restaurantId,
        tableId: tableToBook,
        date: selectedDate,
        timeSlot: selectedTimeSlot,
        guestCount,
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        specialRequests: specialRequests.trim() || undefined,
      });

      if (!res.success) {
        setErrorMsg(res.error || "Reservation failed.");
      } else {
        router.push(`/bookings?id=${res.reservationId}`);
      }
    });
  };

  return (
    <div className="rounded-3xl bg-neutral-900/80 border border-neutral-800 p-6 sm:p-8 space-y-8 shadow-2xl">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
          <span>Reserve Your Table</span>
          <span className="px-2.5 py-0.5 rounded-full bg-tangerine-500/10 border border-tangerine-500/30 text-tangerine-400 text-xs font-semibold">
            Instant Confirmation
          </span>
        </h2>
        <p className="text-xs text-neutral-400 mt-1">
          Select dining atmosphere, party size, and arrival window. ({slotDurationMinutes} min reservation).
        </p>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Step 1: Seating Zone Selector */}
      <div className="space-y-3">
        <label className="text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
          <Utensils className="w-3.5 h-3.5 text-blue-400" />
          1. Select Dining Zone
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {zones.map((zone) => {
            const isSelected = zone.id === selectedZoneId;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => {
                  setSelectedZoneId(zone.id);
                  setSelectedTableId("");
                }}
                className={`p-4 rounded-2xl text-left border transition-all ${
                  isSelected
                    ? "bg-blue-600/10 border-blue-500 text-neutral-900 dark:text-white shadow-lg shadow-blue-500/10"
                    : "bg-neutral-950/60 border-neutral-800 text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:border-neutral-700"
                }`}
              >
                <div className="font-bold text-sm text-white flex items-center justify-between">
                  <span>{zone.name}</span>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-400" />}
                </div>
                {zone.description && (
                  <p className="text-[11px] text-neutral-400 mt-1 line-clamp-2">
                    {zone.description}
                  </p>
                )}
                <div className="mt-2 text-[10px] font-semibold text-neutral-500">
                  {zone.tables.length} tables available
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Party Size & Date */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Party Size */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-tangerine-400" />
            2. Party Size
          </label>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {[1, 2, 3, 4, 5, 6, 8].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => setGuestCount(count)}
                className={`w-10 h-10 rounded-xl text-xs font-bold transition-all ${
                  guestCount === count
                    ? "bg-tangerine-500 text-black shadow-md shadow-tangerine-500/20 scale-105"
                    : "bg-neutral-950 border border-neutral-800 text-neutral-300 hover:border-neutral-700"
                }`}
              >
                {count}
              </button>
            ))}
          </div>
        </div>

        {/* Date Input */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-blue-400" />
            3. Reservation Date
          </label>
          <input
            type="date"
            min={new Date().toISOString().split("T")[0]}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-neutral-100 text-xs font-semibold focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* Step 3: Time Slot Pills */}
      <div className="space-y-3">
        <label className="text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-tangerine-400" />
          4. Available Time Slots
        </label>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {timeSlots.map((slot) => {
            const isSelected = selectedTimeSlot === slot;
            return (
              <button
                key={slot}
                type="button"
                onClick={() => setSelectedTimeSlot(slot)}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                  isSelected
                    ? "bg-tangerine-500 text-black border-tangerine-400 shadow-md shadow-tangerine-500/20 scale-105"
                    : "bg-neutral-950/70 border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-700"
                }`}
              >
                {slot}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 4: Contact Details & Submit */}
      <form onSubmit={handleBooking} noValidate className="pt-4 border-t border-neutral-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Contact & Notes</h3>
          <span className="text-[10px] text-neutral-500">* Required fields</span>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-medium text-neutral-300">
                Your Full Name <span className="text-rose-400">*</span>
              </label>
              {nameTouched && !nameError && guestName.trim().length >= 2 && (
                <span className="text-[10px] text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Valid
                </span>
              )}
            </div>
            <input
              type="text"
              required
              maxLength={60}
              value={guestName}
              onChange={handleNameChange}
              onBlur={() => {
                setNameTouched(true);
                setNameError(validateName(guestName));
              }}
              placeholder="e.g. Eleanor Vance"
              className={`w-full px-4 py-2.5 rounded-xl bg-neutral-950 border text-neutral-100 text-xs transition-colors focus:outline-none ${
                nameTouched && nameError
                  ? "border-rose-500/80 focus:border-rose-500 bg-rose-950/20 text-rose-100"
                  : "border-neutral-800 focus:border-blue-500"
              }`}
              aria-invalid={!!(nameTouched && nameError)}
            />
            {nameTouched && nameError ? (
              <p className="mt-1 text-[11px] text-rose-400 flex items-center gap-1 font-medium">
                <AlertCircle className="w-3 h-3 flex-shrink-0" />
                {nameError}
              </p>
            ) : (
              <p className="mt-1 text-[10px] text-neutral-500">
                Full name for host check-in
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-medium text-neutral-300">
                Phone Number <span className="text-rose-400">*</span>
              </label>
              {phoneTouched && !phoneError && guestPhone.trim().length >= 7 && (
                <span className="text-[10px] text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Valid
                </span>
              )}
            </div>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              maxLength={25}
              value={guestPhone}
              onChange={handlePhoneChange}
              onBlur={() => {
                setPhoneTouched(true);
                setPhoneError(validatePhone(guestPhone));
              }}
              placeholder="+1 (555) 000-0000"
              className={`w-full px-4 py-2.5 rounded-xl bg-neutral-950 border text-neutral-100 text-xs transition-colors focus:outline-none ${
                phoneTouched && phoneError
                  ? "border-rose-500/80 focus:border-rose-500 bg-rose-950/20 text-rose-100"
                  : "border-neutral-800 focus:border-blue-500"
              }`}
              aria-invalid={!!(phoneTouched && phoneError)}
            />
            {phoneTouched && phoneError ? (
              <p className="mt-1 text-[11px] text-rose-400 flex items-center gap-1 font-medium">
                <AlertCircle className="w-3 h-3 flex-shrink-0" />
                {phoneError}
              </p>
            ) : (
              <p className="mt-1 text-[10px] text-neutral-500">
                Numbers only (7–15 digits, letters blocked)
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="text-[11px] font-medium text-neutral-400 block mb-1">Special Requests (Optional)</label>
          <input
            type="text"
            value={specialRequests}
            onChange={(e) => setSpecialRequests(e.target.value)}
            placeholder="Birthday celebration, quiet corner booth, high chair..."
            className="w-full px-4 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-neutral-100 text-xs focus:outline-none focus:border-blue-500"
          />
        </div>

        {!user && (
          <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs flex items-center gap-2.5">
            <Lock className="w-4 h-4 flex-shrink-0 text-blue-400" />
            <span>You can explore and pick tables freely, but an account is required to generate your official table pass.</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className={`w-full py-3.5 rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 shadow-xl hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 ${
            !user
              ? "bg-gradient-to-r from-blue-600 to-sky-600 hover:from-blue-500 hover:to-sky-500 text-white shadow-blue-500/20"
              : "bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black shadow-tangerine-500/20"
          }`}
        >
          {isPending ? (
            <span>Securing Your Table...</span>
          ) : !user ? (
            <>
              <Lock className="w-4 h-4" />
              <span>Sign In to Complete Reservation</span>
            </>
          ) : (
            <>
              <span>Confirm Instant Reservation</span>
              <ChevronRight className="w-4 h-4 font-black" />
            </>
          )}
        </button>
      </form>

      {/* Auth Dialog for Unauthenticated Diners */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultTab="signin"
        redirectUrl={restaurantSlug ? `/venue/${restaurantSlug}` : undefined}
        onSuccess={async () => {
          setAuthModalOpen(false);
          const activeUser = await getCurrentUser();
          if (activeUser) {
            setUser(activeUser);
            setGuestName((prev) => prev || activeUser.name);
          }
          router.refresh();
        }}
      />
    </div>
  );
}