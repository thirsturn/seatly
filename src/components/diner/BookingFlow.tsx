"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createReservation, getBookedTableIds } from "@/app/actions/booking";
import { getCurrentUser } from "@/app/actions/auth";
import AuthModal from "@/components/auth/AuthModal";
import { useToast } from "@/components/ui/ToastProvider";
import { 
  Users, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  Utensils, 
  AlertCircle, 
  ChevronRight,
  Lock,
  LayoutGrid,
  Check,
  Sparkles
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
  const toast = useToast();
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

  // Live booked tables availability
  const [bookedTableIds, setBookedTableIds] = useState<string[]>([]);
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false);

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

  // Active Zone & Tables belonging to the restaurant
  const activeZone = zones.find((z) => z.id === selectedZoneId) || zones[0];
  const tablesInZone = activeZone?.tables || [];

  // Fetch live table availability for the selected restaurant, date, and slot with auto real-time sync
  useEffect(() => {
    let isCancelled = false;

    const fetchAvailability = async (isBackground = false) => {
      if (!isBackground) {
        setIsCheckingAvailability(true);
      }
      try {
        let booked: string[] = [];
        try {
          const apiRes = await fetch(
            `/api/venue/${restaurantId}/availability?date=${selectedDate}&timeSlot=${selectedTimeSlot}`,
            { cache: "no-store" }
          );
          if (apiRes.ok) {
            const data = await apiRes.json();
            if (data.success && Array.isArray(data.bookedTableIds)) {
              booked = data.bookedTableIds;
            }
          } else {
            throw new Error("API error fallback");
          }
        } catch {
          const res = await getBookedTableIds(restaurantId, selectedDate, selectedTimeSlot);
          if (res.success && Array.isArray(res.bookedTableIds)) {
            booked = res.bookedTableIds;
          }
        }

        if (!isCancelled) {
          setBookedTableIds((prev) => {
            const prevKey = [...prev].sort().join(",");
            const newKey = [...booked].sort().join(",");
            return prevKey === newKey ? prev : booked;
          });
        }
      } catch (err) {
        console.error("Live availability query error:", err);
      } finally {
        if (!isCancelled && !isBackground) {
          setIsCheckingAvailability(false);
        }
      }
    };

    // 1. Initial fetch on slot / date change
    fetchAvailability(false);

    // 2. Real-time background sync every 3 seconds for instant multi-guest updates
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchAvailability(true);
      }
    }, 3000);

    // 3. Immediately re-sync when tab gains focus or becomes visible
    const handleReSync = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        fetchAvailability(true);
      }
    };

    window.addEventListener("focus", handleReSync);
    document.addEventListener("visibilitychange", handleReSync);

    return () => {
      isCancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", handleReSync);
      document.removeEventListener("visibilitychange", handleReSync);
    };
  }, [restaurantId, selectedDate, selectedTimeSlot]);

  // Keep selected table valid or auto-suggest the best available table if none selected or if taken
  useEffect(() => {
    if (!activeZone) return;

    const currentSelected = activeZone.tables.find((t) => t.id === selectedTableId);
    const isCurrentBooked = currentSelected && bookedTableIds.includes(currentSelected.id);

    // If no table selected, or previously selected table was just booked by another diner
    if (!currentSelected || isCurrentBooked) {
      // Find the first available table matching guest count
      const bestMatch = activeZone.tables.find(
        (t) => !bookedTableIds.includes(t.id) && t.maxGuests >= guestCount && t.minGuests <= guestCount
      ) || activeZone.tables.find((t) => !bookedTableIds.includes(t.id));

      if (bestMatch) {
        setSelectedTableId(bestMatch.id);
      } else {
        setSelectedTableId("");
      }

      if (isCurrentBooked && currentSelected) {
        setErrorMsg(
          `Table "${currentSelected.label}" was just reserved by another diner. Your selection has been automatically updated.`
        );
      }
    }
  }, [selectedZoneId, bookedTableIds, guestCount, activeZone, selectedTableId]);

  // Currently selected table details
  const selectedTable = activeZone?.tables.find((t) => t.id === selectedTableId);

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

    if (!selectedTableId) {
      setErrorMsg("Please select the specific table you want to book from the available tables list.");
      return;
    }

    if (bookedTableIds.includes(selectedTableId)) {
      setErrorMsg("The selected table has already been booked for this time. Please choose another table.");
      return;
    }

    const tableItem = activeZone?.tables.find((t) => t.id === selectedTableId);
    if (tableItem && guestCount > tableItem.maxGuests) {
      setErrorMsg(`Table "${tableItem.label}" only accommodates up to ${tableItem.maxGuests} guests. Please select a larger table.`);
      return;
    }

    startTransition(async () => {
      const res = await createReservation({
        restaurantId,
        tableId: selectedTableId,
        date: selectedDate,
        timeSlot: selectedTimeSlot,
        guestCount,
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        specialRequests: specialRequests.trim() || undefined,
      });

      if (!res.success) {
        setErrorMsg(res.error || "Reservation failed.");
        toast.error(res.error || "Reservation failed.", "Booking Failed");
      } else {
        toast.success("Your table has been reserved successfully!", "Booking Confirmed 🎉");
        router.push(`/bookings?id=${res.reservationId}`);
      }
    });
  };

  return (
    <div className="rounded-3xl bg-neutral-900/90 border border-neutral-800 p-6 sm:p-8 space-y-8 shadow-2xl backdrop-blur-xl">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
          <span>Reserve Your Table</span>
          <span className="px-2.5 py-0.5 rounded-full bg-tangerine-500/10 border border-tangerine-500/30 text-tangerine-400 text-xs font-semibold">
            Pick Your Table
          </span>
        </h2>
        <p className="text-xs text-neutral-400 mt-1">
          Choose your preferred dining zone, slot, and select the exact table you want. ({slotDurationMinutes} min dining window).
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
            const availableCount = zone.tables.filter((t) => !bookedTableIds.includes(t.id)).length;

            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => {
                  setSelectedZoneId(zone.id);
                }}
                className={`p-4 rounded-2xl text-left border transition-all ${
                  isSelected
                    ? "bg-blue-600/10 border-blue-500 text-neutral-900 dark:text-white shadow-lg shadow-blue-500/10"
                    : "bg-neutral-950/60 border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-700"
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
                <div className="mt-2 text-[10px] font-semibold text-neutral-400 flex items-center gap-1.5">
                  <span className={availableCount > 0 ? "text-emerald-400" : "text-rose-400"}>
                    {availableCount} of {zone.tables.length} tables open
                  </span>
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
            {[1, 2, 3, 4, 5, 6, 8, 10].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => setGuestCount(count)}
                className={`w-10 h-10 rounded-xl text-xs font-bold transition-all flex-shrink-0 ${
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

      {/* Step 4: Choose Desired Table (Interactive Table Picker) */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <label className="text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
            <LayoutGrid className="w-3.5 h-3.5 text-tangerine-400" />
            <span>5. Pick Your Desired Table in {activeZone?.name || "Restaurant"}</span>
          </label>
          <div className="flex items-center gap-2">
            {isCheckingAvailability ? (
              <span className="text-[10px] text-neutral-400 animate-pulse flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-tangerine-400 animate-ping" />
                Checking live tables...
              </span>
            ) : (
              <span className="text-[10px] text-neutral-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-emerald-400 font-semibold">Live Sync</span>
                <span className="text-neutral-600">•</span>
                <span>
                  {tablesInZone.filter((t) => !bookedTableIds.includes(t.id)).length} of {tablesInZone.length} tables open
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Selected Table Highlight Callout */}
        {selectedTable && (
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-tangerine-500/10 via-neutral-950 to-neutral-950 border border-tangerine-500/30 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-tangerine-500/20 border border-tangerine-500/40 flex-shrink-0 flex items-center justify-center text-tangerine-400">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                  <span>Selected: {selectedTable.label}</span>
                  <span className="text-[10px] font-medium text-neutral-400">({activeZone?.name})</span>
                </div>
                <p className="text-[11px] text-neutral-400 truncate">
                  Capacity: {selectedTable.minGuests}–{selectedTable.maxGuests} guests • Ready for your reservation
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-tangerine-500 text-black text-[10px] font-extrabold uppercase tracking-wider shadow-sm shadow-tangerine-500/30 flex-shrink-0">
              Your Choice
            </span>
          </div>
        )}

        {/* Table Cards Grid */}
        {tablesInZone.length === 0 ? (
          <div className="p-6 rounded-2xl bg-neutral-950/60 border border-neutral-800 text-center space-y-1">
            <p className="text-xs font-semibold text-neutral-300">No tables configured in this zone yet.</p>
            <p className="text-[11px] text-neutral-500">Please choose another dining zone above.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {tablesInZone.map((table) => {
              const isBooked = bookedTableIds.includes(table.id);
              const isSelected = selectedTableId === table.id;
              const isTooSmall = guestCount > table.maxGuests;
              const isTooBig = guestCount < table.minGuests;
              const fitsParty = !isTooSmall && !isTooBig;

              return (
                <button
                  key={table.id}
                  type="button"
                  disabled={isBooked}
                  onClick={() => {
                    setSelectedTableId(table.id);
                    setErrorMsg(null);
                  }}
                  className={`p-4 rounded-2xl text-left border transition-all relative overflow-hidden group flex flex-col justify-between min-h-[105px] ${
                    isBooked
                      ? "opacity-40 cursor-not-allowed bg-neutral-950/40 border-neutral-800/80 text-neutral-500"
                      : isSelected
                      ? "bg-gradient-to-br from-tangerine-500/15 to-neutral-900 border-tangerine-500 text-white shadow-xl shadow-tangerine-500/15 ring-2 ring-tangerine-500/40 scale-[1.01]"
                      : "bg-neutral-950/70 border-neutral-800 text-neutral-300 hover:border-neutral-700 hover:bg-neutral-900/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2 w-full">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-8 h-8 rounded-xl flex-shrink-0 flex items-center justify-center text-xs font-black transition-transform group-hover:scale-105 ${
                        isSelected
                          ? "bg-tangerine-500 text-black font-extrabold shadow-md shadow-tangerine-500/30"
                          : isBooked
                          ? "bg-neutral-800 text-neutral-500"
                          : "bg-neutral-900 text-neutral-200 border border-neutral-800 group-hover:border-neutral-700"
                      }`}>
                        {table.label.replace(/[^0-9]/g, "") || table.label.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-xs text-white truncate leading-tight">
                          {table.label}
                        </div>
                        <span className="text-[11px] text-neutral-400 block leading-tight font-medium mt-0.5">
                          Seats {table.minGuests}–{table.maxGuests}
                        </span>
                      </div>
                    </div>

                    {/* Status Badges */}
                    <div className="flex-shrink-0">
                      {isBooked ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-[10px] font-bold flex items-center gap-1 whitespace-nowrap">
                          <Lock className="w-2.5 h-2.5" /> Booked
                        </span>
                      ) : isSelected ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-tangerine-500 text-black text-[10px] font-black flex items-center gap-1 shadow-sm whitespace-nowrap">
                          <Check className="w-3 h-3 stroke-[3]" /> Selected
                        </span>
                      ) : fitsParty ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-semibold whitespace-nowrap">
                          Ideal Fit
                        </span>
                      ) : isTooSmall ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-semibold whitespace-nowrap">
                          Max {table.maxGuests}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-neutral-800/80 flex items-center justify-between text-[11px] gap-2 w-full mt-auto">
                    <span className="text-neutral-400 text-[10px] truncate">
                      {activeZone.name}
                    </span>
                    {!isBooked && (
                      <span className={`text-[10px] font-semibold flex-shrink-0 transition-colors ${
                        isSelected ? "text-tangerine-400 font-bold" : "text-neutral-500 group-hover:text-neutral-300"
                      }`}>
                        {isSelected ? "Selected Table" : "Tap to Select"}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Step 5: Contact Details & Submit */}
      <form onSubmit={handleBooking} noValidate className="pt-4 border-t border-neutral-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <span>Contact & Reservation Notes</span>
          </h3>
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
            placeholder="Birthday celebration, quiet corner, high chair..."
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
            <span>Securing {selectedTable ? selectedTable.label : "Your Table"}...</span>
          ) : !user ? (
            <>
              <Lock className="w-4 h-4" />
              <span>Sign In to Reserve {selectedTable ? selectedTable.label : "Table"}</span>
            </>
          ) : (
            <>
              <span>Confirm Reservation for {selectedTable ? selectedTable.label : "Selected Table"}</span>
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