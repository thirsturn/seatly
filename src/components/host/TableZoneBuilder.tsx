"use client";

import { useState, useTransition, useEffect } from "react";
import { 
  createZone, 
  deleteZone, 
  createTable, 
  toggleTableActive, 
  deleteTable 
} from "@/app/actions/table-builder";
import { 
  Users, 
  Plus, 
  Trash2, 
  Power, 
  AlertCircle, 
  X 
} from "lucide-react";

export interface ZoneWithTables {
  id: string;
  name: string;
  description: string | null;
  tables: Array<{
    id: string;
    label: string;
    minGuests: number;
    maxGuests: number;
    isActive: boolean;
  }>;
}

interface TableZoneBuilderProps {
  restaurantId: string;
  initialZones: ZoneWithTables[];
}

export default function TableZoneBuilder({ restaurantId, initialZones }: TableZoneBuilderProps) {
  const [zones, setZones] = useState<ZoneWithTables[]>(initialZones);
  const [isPending, startTransition] = useTransition();

  // Reset zones whenever switching restaurants or props update
  useEffect(() => {
    setZones(initialZones);
  }, [restaurantId, initialZones]);

  // Modals state
  const [isZoneModalOpen, setIsZoneModalOpen] = useState(false);
  const [zoneName, setZoneName] = useState("");
  const [zoneDesc, setZoneDesc] = useState("");

  const [activeZoneForTable, setActiveZoneForTable] = useState<string | null>(null);
  const [tableLabel, setTableLabel] = useState("");
  const [minGuests, setMinGuests] = useState(2);
  const [maxGuests, setMaxGuests] = useState(4);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Capacity calculations
  const totalZones = zones.length;
  const totalTables = zones.reduce((acc, z) => acc + z.tables.length, 0);
  const activeTables = zones.reduce(
    (acc, z) => acc + z.tables.filter((t) => t.isActive).length,
    0
  );
  const totalCapacity = zones.reduce(
    (acc, z) =>
      acc +
      z.tables.filter((t) => t.isActive).reduce((tAcc, t) => tAcc + t.maxGuests, 0),
    0
  );

  // 1. Create Zone Handler
  const handleCreateZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneName.trim()) return;

    startTransition(async () => {
      const res = await createZone({
        restaurantId,
        name: zoneName,
        description: zoneDesc,
      });

      if (res.success && res.zone) {
        setZones((prev) => [...prev, { ...res.zone, tables: [] }]);
        setIsZoneModalOpen(false);
        setZoneName("");
        setZoneDesc("");
      } else {
        setErrorMsg(res.error || "Failed to create zone.");
      }
    });
  };

  // 2. Delete Zone Handler
  const handleDeleteZone = (zoneId: string) => {
    if (confirm("Delete this entire zone and all tables inside it?")) {
      startTransition(async () => {
        const res = await deleteZone(zoneId);
        if (res.success) {
          setZones((prev) => prev.filter((z) => z.id !== zoneId));
        }
      });
    }
  };

  // 3. Create Table Handler
  const handleCreateTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeZoneForTable || !tableLabel.trim()) return;

    startTransition(async () => {
      const res = await createTable({
        restaurantId,
        zoneId: activeZoneForTable,
        label: tableLabel,
        minGuests,
        maxGuests,
      });

      if (res.success && res.table) {
        setZones((prev) =>
          prev.map((z) =>
            z.id === activeZoneForTable
              ? { ...z, tables: [...z.tables, res.table] }
              : z
          )
        );
        setActiveZoneForTable(null);
        setTableLabel("");
        setMinGuests(2);
        setMaxGuests(4);
      } else {
        setErrorMsg(res.error || "Failed to create table.");
      }
    });
  };

  // 4. Toggle Active State Handler
  const handleToggleActive = (zoneId: string, tableId: string, currentActive: boolean) => {
    startTransition(async () => {
      const res = await toggleTableActive(tableId, !currentActive);
      if (res.success) {
        setZones((prev) =>
          prev.map((z) =>
            z.id === zoneId
              ? {
                  ...z,
                  tables: z.tables.map((t) =>
                    t.id === tableId ? { ...t, isActive: !currentActive } : t
                  ),
                }
              : z
          )
        );
      }
    });
  };

  // 5. Delete Table Handler
  const handleDeleteTable = (zoneId: string, tableId: string) => {
    if (confirm("Delete this table?")) {
      startTransition(async () => {
        const res = await deleteTable(tableId);
        if (res.success) {
          setZones((prev) =>
            prev.map((z) =>
              z.id === zoneId
                ? { ...z, tables: z.tables.filter((t) => t.id !== tableId) }
                : z
            )
          );
        }
      });
    }
  };

  return (
    <div className="space-y-8">
      {/* 1. Metric Overview Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-neutral-900/80 border border-neutral-800">
          <span className="text-xs font-semibold text-neutral-400">Total Zones</span>
          <div className="text-2xl sm:text-3xl font-black text-white mt-1">
            {totalZones}
          </div>
          <span className="text-[11px] text-neutral-500">Seating atmospheres</span>
        </div>

        <div className="p-5 rounded-2xl bg-neutral-900/80 border border-neutral-800">
          <span className="text-xs font-semibold text-neutral-400">Total Tables</span>
          <div className="text-2xl sm:text-3xl font-black text-white mt-1">
            {totalTables}
          </div>
          <span className="text-[11px] text-neutral-500">{activeTables} currently active</span>
        </div>

        <div className="p-5 rounded-2xl bg-neutral-900/80 border border-tangerine-500/20 shadow-lg shadow-tangerine-500/5">
          <span className="text-xs font-semibold text-tangerine-400">Total Capacity</span>
          <div className="text-2xl sm:text-3xl font-black text-white mt-1">
            {totalCapacity}
          </div>
          <span className="text-[11px] text-neutral-500">Max concurrent diners</span>
        </div>

        {/* Add Zone Trigger Card */}
        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setIsZoneModalOpen(true);
          }}
          className="p-5 rounded-2xl bg-neutral-900/40 border border-dashed border-neutral-700 hover:border-tangerine-500/60 hover:bg-tangerine-500/5 text-left transition-all group flex flex-col justify-between"
        >
          <div className="w-8 h-8 rounded-xl bg-tangerine-500/10 text-tangerine-400 flex items-center justify-center group-hover:scale-110 transition-transform">
            <Plus className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-bold text-white group-hover:text-tangerine-300">
              + New Seating Zone
            </span>
            <p className="text-[11px] text-neutral-500 mt-0.5">Add Patio, Rooftop, etc.</p>
          </div>
        </button>
      </div>

      {/* 2. Zone Sections Grid */}
      <div className="space-y-6">
        {zones.map((zone) => {
          const zoneCapacity = zone.tables
            .filter((t) => t.isActive)
            .reduce((acc, t) => acc + t.maxGuests, 0);

          return (
            <div
              key={zone.id}
              className="rounded-3xl bg-neutral-950/80 border border-neutral-800/90 p-6 space-y-6 shadow-xl"
            >
              {/* Zone Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800/80 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-tangerine-400" />
                    <h3 className="text-xl font-black text-white">{zone.name}</h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-neutral-900 border border-neutral-800 text-[11px] font-semibold text-neutral-400">
                      {zone.tables.length} tables • {zoneCapacity} seats
                    </span>
                  </div>
                  {zone.description && (
                    <p className="text-xs text-neutral-400">{zone.description}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setActiveZoneForTable(zone.id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Table</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteZone(zone.id)}
                    className="p-2 rounded-xl bg-neutral-900 hover:bg-rose-500/10 text-neutral-500 hover:text-rose-400 border border-neutral-800 transition-colors"
                    title="Delete Zone"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Tables Inside this Zone */}
              {zone.tables.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {zone.tables.map((table) => (
                    <div
                      key={table.id}
                      className={`p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-3 ${
                        table.isActive
                          ? "bg-neutral-900/60 border-neutral-800 hover:border-neutral-700"
                          : "bg-neutral-950/40 border-neutral-900 opacity-60"
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-black text-sm text-white">{table.label}</h4>
                          <span className="text-[11px] text-neutral-400 flex items-center gap-1 mt-0.5">
                            <Users className="w-3 h-3 text-neutral-500" />
                            {table.minGuests}–{table.maxGuests} guests
                          </span>
                        </div>

                        {/* Active / Inactive Status Indicator */}
                        <span
                          className={`w-2 h-2 rounded-full ${
                            table.isActive ? "bg-emerald-400" : "bg-neutral-600"
                          }`}
                          title={table.isActive ? "Active" : "Out of service"}
                        />
                      </div>

                      {/* Card Action Controls */}
                      <div className="flex items-center justify-between pt-2 border-t border-neutral-800/60 text-xs">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(zone.id, table.id, table.isActive)}
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                            table.isActive
                              ? "text-neutral-400 hover:text-amber-400"
                              : "text-emerald-400 hover:underline"
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          <span>{table.isActive ? "Set Maintenance" : "Activate"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteTable(zone.id, table.id)}
                          className="text-neutral-600 hover:text-rose-400 transition-colors"
                          title="Delete Table"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 rounded-2xl bg-neutral-900/20 border border-dashed border-neutral-800 text-center space-y-2">
                  <p className="text-xs text-neutral-400">No tables configured in {zone.name} yet.</p>
                  <button
                    type="button"
                    onClick={() => setActiveZoneForTable(zone.id)}
                    className="text-xs font-bold text-blue-400 hover:underline inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add first table
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 3. Modal: Add Dining Zone */}
      {isZoneModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-neutral-950 border border-neutral-800 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-white">Create Dining Zone</h3>
                <p className="text-xs text-neutral-400">Add a new seating area to your restaurant</p>
              </div>
              <button
                type="button"
                onClick={() => setIsZoneModalOpen(false)}
                className="p-1.5 rounded-xl bg-neutral-900 text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleCreateZone} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-neutral-300 block mb-1">
                  Zone Name *
                </label>
                <input
                  type="text"
                  required
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  placeholder="e.g. Rooftop Lounge, Garden Patio, Main Dining"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-300 block mb-1">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  value={zoneDesc}
                  onChange={(e) => setZoneDesc(e.target.value)}
                  placeholder="e.g. Open-air terrace with heated lamps and city view"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsZoneModalOpen(false)}
                  className="py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-400 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="py-2.5 rounded-xl bg-tangerine-500 hover:bg-tangerine-400 text-black text-xs font-extrabold shadow-md shadow-tangerine-500/20 disabled:opacity-50"
                >
                  {isPending ? "Creating..." : "Save Zone"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Modal: Add Table to Zone */}
      {activeZoneForTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-neutral-950 border border-neutral-800 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-white">Add Table</h3>
                <p className="text-xs text-neutral-400">
                  Zone: {zones.find((z) => z.id === activeZoneForTable)?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveZoneForTable(null)}
                className="p-1.5 rounded-xl bg-neutral-900 text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleCreateTable} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-neutral-300 block mb-1">
                  Table Label *
                </label>
                <input
                  type="text"
                  required
                  value={tableLabel}
                  onChange={(e) => setTableLabel(e.target.value)}
                  placeholder="e.g. Table 4, Booth B, Bar High-Top"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-300 block mb-1">
                    Min Guests
                  </label>
                  <select
                    value={minGuests}
                    onChange={(e) => setMinGuests(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs"
                  >
                    {[1, 2, 4, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? "guest" : "guests"}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-300 block mb-1">
                    Max Capacity
                  </label>
                  <select
                    value={maxGuests}
                    onChange={(e) => setMaxGuests(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs"
                  >
                    {[2, 4, 6, 8, 10].map((n) => (
                      <option key={n} value={n}>
                        {n} guests
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveZoneForTable(null)}
                  className="py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-400 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold shadow-md shadow-blue-500/20 disabled:opacity-50"
                >
                  {isPending ? "Adding..." : "Add Table"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}