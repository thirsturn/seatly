// let client to pick table for booking

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createReservation } from "@/app/actions/booking";
import { 
  Users, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  Utensils, 
  AlertCircle, 
  ChevronRight 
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
  zones: TableZone[];
  slotDurationMinutes: number;
}

export default function BookingFlow({ restaurantId, zones, slotDurationMinutes }: BookingFlowProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Selection states
  const [selectedZoneId, setSelectedZoneId] = useState<string>(zones[0]?.id || "");
  const [guestCount, setGuestCount] = useState<number>(2);
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>("19:00");
  const [selectedTableId, setSelectedTableId] = useState<string>("");

  // Contact form states
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filter available tables in the active zone matching guest count
  const activeZone = zones.find((z) => z.id === selectedZoneId);
  const availableTables = activeZone?.tables.filter(
    (t) => t.maxGuests >= guestCount && t.minGuests <= guestCount
  ) || [];

  // Default timeslot options
  const sampleTimeSlots = [
    "12:00", "12:30", "13:00", "13:30",
    "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30"
  ];

  const handleBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    // Auto-pick table if not manually chosen
    const tableToBook = selectedTableId || availableTables[0]?.id;

    if (!tableToBook) {
      setErrorMsg("No suitable table found for this party size in this zone. Please select another zone or party size.");
      return;
    }

    if (!guestName.trim() || !guestPhone.trim()) {
      setErrorMsg("Please provide your name and contact phone number.");
      return;
    }

    startTransition(async () => {
      const res = await createReservation({
        restaurantId,
        tableId: tableToBook,
        date: selectedDate,
        timeSlot: selectedTimeSlot,
        guestCount,
        guestName,
        guestPhone,
        specialRequests,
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
                    ? "bg-blue-600/10 border-blue-500 text-white shadow-lg shadow-blue-500/10"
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
          {sampleTimeSlots.map((slot) => {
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
      <form onSubmit={handleBooking} className="pt-4 border-t border-neutral-800 space-y-4">
        <h3 className="text-sm font-bold text-white">Contact & Notes</h3>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-medium text-neutral-400 block mb-1">Your Full Name *</label>
            <input
              type="text"
              required
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="e.g. Eleanor Vance"
              className="w-full px-4 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-neutral-100 text-xs focus:outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-neutral-400 block mb-1">Phone Number *</label>
            <input
              type="tel"
              required
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              placeholder="+1 (555) 000-0000"
              className="w-full px-4 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-neutral-100 text-xs focus:outline-none focus:border-blue-500"
            />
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

        <button
          type="submit"
          disabled={isPending}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-sm font-extrabold flex items-center justify-center gap-2 shadow-xl shadow-tangerine-500/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50"
        >
          {isPending ? (
            <span>Securing Your Table...</span>
          ) : (
            <>
              <span>Confirm Instant Reservation</span>
              <ChevronRight className="w-4 h-4 font-black" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}