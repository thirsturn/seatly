"use client";

import { useEffect, useState, useTransition } from "react";
import { QRCodeSVG } from "qrcode.react";
import { cancelReservation } from "@/app/actions/cancel-booking";
import { 
  Calendar, 
  Clock, 
  MapPin, 
  Users, 
  Utensils, 
  Download, 
  Navigation, 
  CheckCircle2,
  XCircle,
  WifiOff
} from "lucide-react";

export interface ReservationData {
  id: string;
  qrCodeToken: string;
  guestName: string;
  guestCount: number;
  startTime: string | Date;
  endTime: string | Date;
  status: string;
  specialRequests?: string | null;
  restaurant: {
    id: string;
    name: string;
    city: string;
    address: string;
    cuisine: string;
  };
  table: {
    label: string;
    zone: {
      name: string;
    };
  };
}

interface QRCodePassProps {
  reservation: ReservationData;
  isHero?: boolean;
}

export default function QRCodePass({ reservation, isHero = false }: QRCodePassProps) {
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState(reservation.status);

  // Format dates & times
  const startDate = new Date(reservation.startTime);
  const endDate = new Date(reservation.endTime);

  const formattedDate = startDate.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

  const formattedTime = `${startDate.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  })} – ${endDate.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  })}`;

  // 1. PWA Offline Caching into localStorage
  useEffect(() => {
    try {
      const cached = JSON.parse(localStorage.getItem("seatly_cached_passes") || "[]");
      const exists = cached.some((p: ReservationData) => p.id === reservation.id);
      if (!exists) {
        cached.unshift(reservation);
        localStorage.setItem("seatly_cached_passes", JSON.stringify(cached.slice(0, 10)));
      }
    } catch {
      // Storage access fallback
    }
  }, [reservation]);

  // 2. Export to Calendar (.ics file generator)
  const downloadCalendarInvite = () => {
    const formatICSDate = (d: Date) =>
      d.toISOString().replace(/-|:|\.\d+/g, "");

    const icsContent = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      `SUMMARY:Table at ${reservation.restaurant.name} (${reservation.table.label})`,
      `DESCRIPTION:Seatly reservation for ${reservation.guestCount} guests in ${reservation.table.zone.name}. Pass Code: ${reservation.qrCodeToken}`,
      `LOCATION:${reservation.restaurant.address}, ${reservation.restaurant.city}`,
      `DTSTART:${formatICSDate(startDate)}`,
      `DTEND:${formatICSDate(endDate)}`,
      "STATUS:CONFIRMED",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Seatly-${reservation.restaurant.name.replace(/\s+/g, "_")}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 3. Cancel Booking Handler
  const handleCancel = () => {
    if (confirm("Are you sure you want to cancel this reservation? Your table will be released.")) {
      startTransition(async () => {
        const res = await cancelReservation(reservation.id);
        if (res.success) {
          setStatus("CANCELLED");
        }
      });
    }
  };

  return (
    <div className={`relative rounded-3xl bg-neutral-900/90 border border-neutral-800 overflow-hidden shadow-2xl ${
      isHero ? "max-w-2xl mx-auto ring-1 ring-tangerine-500/20" : ""
    }`}>
      {/* Top Banner with Restaurant Branding */}
      <div className="p-6 bg-slate-100 dark:bg-gradient-to-r dark:from-neutral-900 dark:via-neutral-950 dark:to-neutral-900 border-b border-slate-200 dark:border-neutral-800 flex items-start justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
            {reservation.restaurant.cuisine}
          </span>
          <h3 className="text-xl sm:text-2xl font-black text-white mt-0.5">
            {reservation.restaurant.name}
          </h3>
          <p className="text-xs text-neutral-400 mt-1 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-neutral-500" />
            <span>{reservation.restaurant.address}, {reservation.restaurant.city}</span>
          </p>
        </div>

        {/* Status Badge */}
        <div>
          {status === "CONFIRMED" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tangerine-500/10 border border-tangerine-500/30 text-tangerine-400 text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Confirmed
            </span>
          )}
          {status === "SEATED" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
              <Utensils className="w-3.5 h-3.5" />
              Seated
            </span>
          )}
          {status === "CANCELLED" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold">
              <XCircle className="w-3.5 h-3.5" />
              Cancelled
            </span>
          )}
        </div>
      </div>

      {/* Ticket Details & Centered QR Code */}
      <div className="p-6 sm:p-8 space-y-6">
        
        {/* The Scannable QR Box */}
        <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-black border border-neutral-800 text-center space-y-3">
          <div className="p-3 bg-white rounded-xl shadow-lg">
            <QRCodeSVG
              value={reservation.qrCodeToken}
              size={180}
              level="H"
              includeMargin={false}
            />
          </div>

          <div>
            <span className="font-mono text-xs font-black tracking-widest text-tangerine-400">
              {reservation.qrCodeToken}
            </span>
            <p className="text-[11px] text-neutral-500 mt-1">
              Present this code to the restaurant host upon arrival
            </p>
          </div>
        </div>

        {/* Reservation Specs Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-neutral-950/70 border border-neutral-800/80 text-xs">
          <div>
            <span className="text-neutral-500 block mb-0.5">Date</span>
            <div className="font-bold text-neutral-200 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-blue-400" />
              <span>{formattedDate}</span>
            </div>
          </div>

          <div>
            <span className="text-neutral-500 block mb-0.5">Window</span>
            <div className="font-bold text-neutral-200 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-tangerine-400" />
              <span>{formattedTime}</span>
            </div>
          </div>

          <div>
            <span className="text-neutral-500 block mb-0.5">Table & Zone</span>
            <div className="font-bold text-neutral-200 flex items-center gap-1">
              <Utensils className="w-3.5 h-3.5 text-sky-400" />
              <span>{reservation.table.label} ({reservation.table.zone.name})</span>
            </div>
          </div>

          <div>
            <span className="text-neutral-500 block mb-0.5">Guests</span>
            <div className="font-bold text-neutral-200 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-purple-400" />
              <span>{reservation.guestCount} Diners</span>
            </div>
          </div>
        </div>

        {/* Guest Name & Notes */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-neutral-400 pt-1">
          <div>
            Reserved for: <strong className="text-white">{reservation.guestName}</strong>
          </div>
          {reservation.specialRequests && (
            <div className="text-[11px] text-neutral-500 italic mt-1 sm:mt-0">
              Note: &ldquo;{reservation.specialRequests}&rdquo;
            </div>
          )}
        </div>

        {/* Offline Security Notice */}
        <div className="flex items-center gap-2 text-[11px] text-neutral-500 bg-neutral-950 p-3 rounded-xl border border-neutral-800/60">
          <WifiOff className="w-3.5 h-3.5 text-tangerine-400 flex-shrink-0" />
          <span>Offline Ready: This ticket is stored locally on your device for instant basement check-in.</span>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          {/* Calendar Download */}
          <button
            type="button"
            onClick={downloadCalendarInvite}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-neutral-950 border border-neutral-800 hover:border-neutral-700 text-neutral-200 text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-blue-400" />
            <span>Add to Calendar</span>
          </button>

          {/* Google Maps Directions */}
          <a
            href={`https://maps.google.com/?q=${encodeURIComponent(
              `${reservation.restaurant.name} ${reservation.restaurant.address} ${reservation.restaurant.city}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-neutral-950 border border-neutral-800 hover:border-neutral-700 text-neutral-200 text-xs font-semibold transition-colors"
          >
            <Navigation className="w-3.5 h-3.5 text-tangerine-400" />
            <span>Directions</span>
          </a>

          {/* Cancel Reservation */}
          {status === "CONFIRMED" && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleCancel}
              className="py-2.5 px-4 rounded-xl bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {isPending ? "Cancelling..." : "Cancel Reservation"}
            </button>
          )}
        </div>

      </div>
    </div>
  );
}