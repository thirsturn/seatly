"use client";

import { useState, useTransition, useEffect } from "react";
import { seatGuest, clearTable, seatWalkIn, getLiveFloorStatus } from "@/app/actions/host-operations";
import QRScannerModal from "@/components/host/QRScannerModal";
import { 
  Users, 
  Clock, 
  UserCheck, 
  LogOut,
  Plus,
  Camera,
  ShieldCheck
} from "lucide-react";

export interface TableWithStatus {
  id: string;
  label: string;
  minGuests: number;
  maxGuests: number;
  zoneId: string;
  zoneName: string;
  status: "VACANT" | "RESERVED" | "SEATED";
  activeReservation?: {
    id: string;
    guestName: string;
    guestCount: number;
    startTime: string | Date;
    endTime: string | Date;
    specialRequests?: string | null;
  };
}

interface LiveFloorMatrixProps {
  restaurantId: string;
  zones: Array<{ id: string; name: string }>;
  initialTables: TableWithStatus[];
  isAdmin?: boolean;
}

export default function LiveFloorMatrix({
  restaurantId,
  zones,
  initialTables,
  isAdmin = false,
}: LiveFloorMatrixProps) {
  const [tables, setTables] = useState<TableWithStatus[]>(initialTables);
  const [selectedZone, setSelectedZone] = useState<string>("all");
  const [isPending, startTransition] = useTransition();
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Background real-time polling to reflect newly booked/seated tables live
  useEffect(() => {
    let isCancelled = false;

    const pollFloor = async () => {
      try {
        const res = await getLiveFloorStatus(restaurantId);
        if (!isCancelled && res.success && res.tables) {
          setTables((prev) => {
            const prevStr = JSON.stringify(prev);
            const nextStr = JSON.stringify(res.tables);
            return prevStr === nextStr ? prev : (res.tables as TableWithStatus[]);
          });
        }
      } catch (err) {
        console.error("Live floor polling error:", err);
      }
    };

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        pollFloor();
      }
    }, 4000);

    const handleFocus = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        pollFloor();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      isCancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [restaurantId]);

  // Walk-in modal state
  const [walkInModalTable, setWalkInModalTable] = useState<TableWithStatus | null>(null);
  const [walkInName, setWalkInName] = useState("");
  const [walkInGuests, setWalkInGuests] = useState(2);

  // Filter tables by zone
  const displayedTables = selectedZone === "all"
    ? tables
    : tables.filter((t) => t.zoneId === selectedZone);

  // Calculate live occupancy stats
  const totalTables = tables.length;
  const vacantCount = tables.filter((t) => t.status === "VACANT").length;
  const reservedCount = tables.filter((t) => t.status === "RESERVED").length;
  const seatedCount = tables.filter((t) => t.status === "SEATED").length;
  const occupancyPercent = totalTables > 0 ? Math.round(((seatedCount + reservedCount) / totalTables) * 100) : 0;

  // Handlers
  const handleSeatGuest = (tableId: string, reservationId: string) => {
    startTransition(async () => {
      const res = await seatGuest(reservationId);
      if (res.success) {
        setTables((prev) =>
          prev.map((t) => (t.id === tableId ? { ...t, status: "SEATED" } : t))
        );
      }
    });
  };

  const handleClearTable = (tableId: string, reservationId: string) => {
    startTransition(async () => {
      const res = await clearTable(reservationId);
      if (res.success) {
        setTables((prev) =>
          prev.map((t) =>
            t.id === tableId
              ? { ...t, status: "VACANT", activeReservation: undefined }
              : t
          )
        );
      }
    });
  };

  const handleSeatWalkInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkInModalTable) return;

    startTransition(async () => {
      const res = await seatWalkIn({
        restaurantId,
        tableId: walkInModalTable.id,
        guestCount: walkInGuests,
        guestName: walkInName.trim() || "Walk-in Guest",
      });

      if (res.success && res.reservation) {
        setTables((prev) =>
          prev.map((t) =>
            t.id === walkInModalTable.id
              ? {
                  ...t,
                  status: "SEATED",
                  activeReservation: {
                    id: res.reservation.id,
                    guestName: res.reservation.guestName,
                    guestCount: res.reservation.guestCount,
                    startTime: res.reservation.startTime,
                    endTime: res.reservation.endTime,
                  },
                }
              : t
          )
        );
        setWalkInModalTable(null);
        setWalkInName("");
      }
    });
  };

  return (
    <div className="space-y-8">
      {/* 1. Live Occupancy Metrics Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Occupancy Rate */}
        <div className="p-5 rounded-2xl bg-neutral-900/80 border border-neutral-800">
          <span className="text-xs font-semibold text-neutral-400">Occupancy Rate</span>
          <div className="text-2xl sm:text-3xl font-black text-white mt-1">
            {occupancyPercent}%
          </div>
          <span className="text-[11px] text-neutral-500">
            {seatedCount + reservedCount} of {totalTables} active
          </span>
        </div>

        {/* Vacant Count */}
        <div className="p-5 rounded-2xl bg-neutral-900/80 border border-emerald-500/20 shadow-lg shadow-emerald-500/5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-400">🟢 Vacant</span>
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white mt-1">
            {vacantCount}
          </div>
          <span className="text-[11px] text-neutral-500">Ready for walk-ins</span>
        </div>

        {/* Reserved Count */}
        <div className="p-5 rounded-2xl bg-neutral-900/80 border border-tangerine-500/20 shadow-lg shadow-tangerine-500/5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-tangerine-400">🟠 Reserved</span>
            <div className="w-2 h-2 rounded-full bg-tangerine-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white mt-1">
            {reservedCount}
          </div>
          <span className="text-[11px] text-neutral-500">Arriving today</span>
        </div>

        {/* Seated Count */}
        <div className="p-5 rounded-2xl bg-neutral-900/80 border border-blue-500/20 shadow-lg shadow-blue-500/5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-400">🔵 Seated</span>
            <div className="w-2 h-2 rounded-full bg-blue-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white mt-1">
            {seatedCount}
          </div>
          <span className="text-[11px] text-neutral-500">Dining in progress</span>
        </div>
      </div>

      {/* 2. Controls Toolbar: Zone Filter Tabs & Scan QR Pass */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedZone("all")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
              selectedZone === "all"
                ? "bg-tangerine-500 text-black border-tangerine-400 shadow-md shadow-tangerine-500/20"
                : "bg-neutral-900/80 border-neutral-800 text-neutral-400 hover:text-white"
            }`}
          >
            All Zones ({totalTables})
          </button>
          {zones.map((zone) => {
            const isSelected = selectedZone === zone.id;
            const zoneTableCount = tables.filter((t) => t.zoneId === zone.id).length;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setSelectedZone(zone.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border whitespace-nowrap ${
                  isSelected
                    ? "bg-tangerine-500 text-black border-tangerine-400 shadow-md shadow-tangerine-500/20"
                    : "bg-neutral-900/80 border-neutral-800 text-neutral-400 hover:text-white"
                }`}
              >
                {zone.name} ({zoneTableCount})
              </button>
            );
          })}
        </div>

        {/* Scan Diner QR Pass Trigger Button (Restricted to Host/Staff) */}
        {isAdmin ? (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-neutral-900/90 border border-neutral-800 text-neutral-400 text-xs font-semibold select-none">
            <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>Admin Oversight (QR Scan Reserved for Host)</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsScannerOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-xs font-black shadow-lg shadow-tangerine-500/20 hover:scale-105 active:scale-95 transition-all whitespace-nowrap"
          >
            <Camera className="w-4 h-4" />
            <span>Scan Diner QR Pass</span>
          </button>
        )}
      </div>

      {/* 3. The Interactive Tables Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {displayedTables.map((table) => {
          const isVacant = table.status === "VACANT";
          const isReserved = table.status === "RESERVED";
          const isSeated = table.status === "SEATED";

          return (
            <div
              key={table.id}
              className={`rounded-3xl p-5 border transition-all flex flex-col justify-between space-y-4 ${
                isVacant
                  ? "bg-neutral-950/80 border-emerald-500/30 hover:border-emerald-500/60 shadow-lg shadow-emerald-500/5"
                  : isReserved
                  ? "bg-neutral-950/80 border-tangerine-500/40 hover:border-tangerine-500/70 shadow-lg shadow-tangerine-500/5"
                  : "bg-neutral-950/80 border-blue-500/40 hover:border-blue-500/70 shadow-lg shadow-blue-500/5"
              }`}
            >
              {/* Card Header: Table Label & Status Pill */}
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="text-lg font-black text-white">{table.label}</h4>
                  <span className="text-[11px] text-neutral-400 font-medium">
                    {table.zoneName}
                  </span>
                </div>

                {/* Status Pill */}
                <div>
                  {isVacant && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Vacant
                    </span>
                  )}
                  {isReserved && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-tangerine-500/10 border border-tangerine-500/30 text-tangerine-400 text-[11px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-tangerine-400" />
                      Reserved
                    </span>
                  )}
                  {isSeated && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[11px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                      Seated
                    </span>
                  )}
                </div>
              </div>

              {/* Table Info / Active Diner Info */}
              <div className="py-2 border-y border-neutral-800/80 text-xs space-y-1.5">
                <div className="flex items-center justify-between text-neutral-400">
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-neutral-500" />
                    Capacity:
                  </span>
                  <span className="text-neutral-200 font-semibold">
                    {table.minGuests}–{table.maxGuests} guests
                  </span>
                </div>

                {/* If Reserved or Seated, display Guest & Time Info */}
                {table.activeReservation && (
                  <div className="pt-1.5 border-t border-neutral-800/60 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-400">Guest:</span>
                      <span className="text-white font-bold truncate max-w-[130px]">
                        {table.activeReservation.guestName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-neutral-400">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-neutral-500" />
                        Window:
                      </span>
                      <span>
                        {new Date(table.activeReservation.startTime).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Card Action Buttons */}
              <div className="pt-1">
                {isAdmin ? (
                  <div className="w-full py-2 px-3 rounded-xl bg-neutral-900/50 border border-neutral-800 text-center select-none">
                    {isVacant && (
                      <span className="text-[11px] font-bold text-emerald-400/90 tracking-wide uppercase">
                        Vacant • Ready
                      </span>
                    )}
                    {isReserved && (
                      <span className="text-[11px] font-bold text-tangerine-400/90 tracking-wide uppercase">
                        Reserved • Awaiting Host
                      </span>
                    )}
                    {isSeated && (
                      <span className="text-[11px] font-bold text-blue-400/90 tracking-wide uppercase">
                        Seated • Dining Active
                      </span>
                    )}
                  </div>
                ) : (
                  <>
                    {/* 1. Vacant State Action: Seat Walk-in */}
                    {isVacant && (
                      <button
                        type="button"
                        onClick={() => {
                          setWalkInModalTable(table);
                          setWalkInGuests(table.minGuests);
                        }}
                        className="w-full py-2.5 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Seat Walk-in</span>
                      </button>
                    )}

                    {/* 2. Reserved State Action: Seat Guest */}
                    {isReserved && table.activeReservation && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleSeatGuest(table.id, table.activeReservation!.id)}
                        className="w-full py-2.5 px-3 rounded-xl bg-tangerine-500 hover:bg-tangerine-400 text-black text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all shadow-md shadow-tangerine-500/20 disabled:opacity-50"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Seat Guest</span>
                      </button>
                    )}

                    {/* 3. Seated State Action: Clear Table */}
                    {isSeated && table.activeReservation && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleClearTable(table.id, table.activeReservation!.id)}
                        className="w-full py-2.5 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-blue-500/30 text-blue-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Clear Table</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. Quick Walk-in Modal (Host Only) */}
      {!isAdmin && walkInModalTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-neutral-950 border border-neutral-800 p-6 space-y-5 shadow-2xl">
            <div>
              <h3 className="text-lg font-black text-white">
                Seat Walk-in on {walkInModalTable.label}
              </h3>
              <p className="text-xs text-neutral-400 mt-0.5">
                {walkInModalTable.zoneName} • Capacity: {walkInModalTable.minGuests}–{walkInModalTable.maxGuests} diners
              </p>
            </div>

            <form onSubmit={handleSeatWalkInSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-neutral-300 block mb-1">
                  Guest Name (Optional)
                </label>
                <input
                  type="text"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="e.g. Walk-in Party"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-100 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-300 block mb-1">
                  Party Size
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 6].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setWalkInGuests(num)}
                      className={`w-9 h-9 rounded-lg text-xs font-bold border transition-all ${
                        walkInGuests === num
                          ? "bg-emerald-500 text-black border-emerald-400 shadow-sm"
                          : "bg-neutral-900 border-neutral-800 text-neutral-300"
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setWalkInModalTable(null)}
                  className="py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-400 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold shadow-md shadow-emerald-500/20 disabled:opacity-50"
                >
                  {isPending ? "Seating..." : "Confirm & Seat"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Live QR Code Scanner Modal (Host Only) */}
      {!isAdmin && (
        <QRScannerModal
          isOpen={isScannerOpen}
          onClose={() => setIsScannerOpen(false)}
          onCheckInSuccess={(reservation) => {
            setTables((prev) =>
              prev.map((t) =>
                t.id === reservation.tableId
                  ? {
                      ...t,
                      status: "SEATED",
                      activeReservation: {
                        id: reservation.id,
                        guestName: reservation.guestName,
                        guestCount: reservation.guestCount,
                        startTime: reservation.startTime,
                        endTime: new Date(new Date(reservation.startTime).getTime() + 90 * 60000),
                        specialRequests: reservation.specialRequests,
                      },
                    }
                  : t
              )
            );
          }}
        />
      )}
    </div>
  );
}