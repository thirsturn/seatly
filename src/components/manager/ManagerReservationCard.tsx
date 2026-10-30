"use client";

import React, { useState, useTransition } from "react";
import { markReservationNoShow } from "@/app/actions/booking";
import { useToast } from "@/components/ui/ToastProvider";
import { PhoneCall, AlertTriangle, UserX, CheckCircle2, Clock } from "lucide-react";

export interface ReservationCardData {
  id: string;
  guestName: string;
  guestPhone: string;
  guestCount: number;
  startTime: Date | string;
  status: string;
  qrCodeToken: string;
  specialRequests: string | null;
  table: {
    label: string;
  };
}

interface ManagerReservationCardProps {
  reservation: ReservationCardData;
}

export default function ManagerReservationCard({ reservation }: ManagerReservationCardProps) {
  const [status, setStatus] = useState(reservation.status);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();

  const start = new Date(reservation.startTime);
  const timeStr = start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateStr = start.toLocaleDateString([], { month: "short", day: "numeric" });

  // Grace period check: 15 minutes after start time
  const now = Date.now();
  const startTimeMs = start.getTime();
  const isPastGracePeriod = status === "CONFIRMED" && now > startTimeMs + 15 * 60000;
  const isUpcoming = status === "CONFIRMED" && now <= startTimeMs + 15 * 60000;

  const handleMarkNoShow = () => {
    if (
      !confirm(
        `Are you sure you want to mark "${reservation.guestName}" as No-Show?\n\nThis will cancel the booking, release Table "${reservation.table.label}" immediately, and alert the diner.`
      )
    ) {
      return;
    }

    startTransition(async () => {
      const res = await markReservationNoShow(reservation.id);
      if (res.success) {
        setStatus("NO_SHOW");
        toast.info(
          res.message || `Table "${reservation.table.label}" has been released.`,
          "Marked as No-Show"
        );
      } else {
        toast.error(res.error || "Failed to mark as no-show.", "Error");
      }
    });
  };

  return (
    <div
      className={`p-4 rounded-2xl border transition-all space-y-3 ${
        status === "NO_SHOW"
          ? "bg-rose-950/20 border-rose-900/40 opacity-75"
          : isPastGracePeriod
          ? "bg-neutral-900/90 border-amber-500/40 shadow-lg shadow-amber-500/5"
          : "bg-neutral-900/80 border-neutral-800 hover:border-neutral-700"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${
              status === "NO_SHOW"
                ? "bg-rose-500/20 text-rose-400"
                : "bg-neutral-800 text-white"
            }`}
          >
            {reservation.guestName.charAt(0).toUpperCase()}
          </span>
          <div>
            <h4 className="text-xs font-bold text-white">{reservation.guestName}</h4>
            <span className="text-[10px] text-neutral-400 flex items-center gap-1">
              <PhoneCall className="w-2.5 h-2.5" />
              {reservation.guestPhone}
            </span>
          </div>
        </div>

        {/* Status Badge */}
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
            status === "SEATED"
              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
              : status === "NO_SHOW"
              ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
              : isPastGracePeriod
              ? "bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse"
              : "bg-blue-500/20 text-blue-400 border border-blue-500/30"
          }`}
        >
          {status === "CONFIRMED" && isPastGracePeriod ? "Late (No Check-in)" : status}
        </span>
      </div>

      {/* Table & Time details */}
      <div className="p-2.5 rounded-xl bg-neutral-950/60 border border-neutral-850 grid grid-cols-3 gap-2 text-center text-xs">
        <div>
          <div className="text-[10px] text-neutral-500 uppercase font-semibold">Table</div>
          <div className="font-bold text-white truncate">{reservation.table.label}</div>
        </div>
        <div>
          <div className="text-[10px] text-neutral-500 uppercase font-semibold">Time</div>
          <div className="font-bold text-white">{timeStr}</div>
        </div>
        <div>
          <div className="text-[10px] text-neutral-500 uppercase font-semibold">Party</div>
          <div className="font-bold text-white">{reservation.guestCount} Guests</div>
        </div>
      </div>

      {/* Token & Date */}
      <div className="flex items-center justify-between text-[11px] text-neutral-400 pt-1">
        <span>
          Pass:{" "}
          <code className="text-tangerine-400 font-mono font-bold">
            {reservation.qrCodeToken}
          </code>
        </span>
        <span>{dateStr}</span>
      </div>

      {/* Special Requests */}
      {reservation.specialRequests && (
        <p className="text-[11px] text-neutral-400 italic bg-neutral-950 p-2 rounded-lg border border-neutral-850">
          &ldquo;{reservation.specialRequests}&rdquo;
        </p>
      )}

      {/* Overdue Alert Banner & Actions */}
      {status === "CONFIRMED" && (
        <div className="pt-1 flex items-center justify-between gap-2 border-t border-neutral-800/80">
          {isPastGracePeriod ? (
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-400">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Over 15 mins late</span>
            </div>
          ) : (
            <div className="flex items-center gap-1 text-[10px] text-neutral-500">
              <Clock className="w-3 h-3" />
              <span>Scheduled arrival</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleMarkNoShow}
            disabled={isPending}
            className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 transition-all active:scale-95 disabled:opacity-50 ${
              isPastGracePeriod
                ? "bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30 shadow-md shadow-rose-500/10"
                : "bg-neutral-800 hover:bg-rose-500/15 text-neutral-400 hover:text-rose-400 border border-neutral-700"
            }`}
            title="Mark Diner as No-Show and free this table"
          >
            <UserX className="w-3.5 h-3.5" />
            <span>{isPending ? "Releasing..." : "Mark No-Show"}</span>
          </button>
        </div>
      )}

      {/* If already marked as NO_SHOW */}
      {status === "NO_SHOW" && (
        <div className="text-[10px] font-bold text-rose-400/80 flex items-center gap-1 pt-1 border-t border-rose-950">
          <UserX className="w-3 h-3" />
          <span>Table released as No-Show</span>
        </div>
      )}
    </div>
  );
}
