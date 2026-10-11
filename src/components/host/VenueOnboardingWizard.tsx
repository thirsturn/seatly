"use client";

import { useState, useTransition, useRef } from "react";
import { createVenueOnboarding } from "@/app/actions/venue-onboarding";
import { uploadVenueImages } from "@/app/actions/upload-image";
import Image from "next/image";
import Link from "next/link";
import { 
  Store, 
  Clock, 
  Layers, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  ArrowLeft, 
  Sparkles,
  ShieldCheck,
  LayoutGrid,
  Upload,
  X,
  Plus,
  Loader2,
  Image as ImageIcon,
  Star,
  Trash2,
  Users,
  ChevronDown,
  ChevronUp,
  UtensilsCrossed
} from "lucide-react";
import { AVAILABLE_VIBES, MAX_VIBES_PER_RESTAURANT } from "@/lib/vibes";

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
  const [selectedVibes, setSelectedVibes] = useState<string[]>(["coffee"]);

  const toggleVibe = (vibeId: string) => {
    setSelectedVibes((prev) =>
      prev.includes(vibeId)
        ? prev.filter((id) => id !== vibeId)
        : prev.length < MAX_VIBES_PER_RESTAURANT
        ? [...prev, vibeId]
        : prev
    );
  };
  
  // Image Upload State
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([]);
  const [photoUrl, setPhotoUrl] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [openTime, setOpenTime] = useState("08:00");
  const [closeTime, setCloseTime] = useState("22:00");
  const [slotDuration, setSlotDuration] = useState(90);

  // Custom Unique Zones & Tables State
  const [zones, setZones] = useState<Array<{
    id: string;
    name: string;
    description: string;
    tables: Array<{
      id: string;
      label: string;
      minGuests: number;
      maxGuests: number;
    }>;
  }>>([
    {
      id: "zone-1",
      name: "Main Dining Room",
      description: "Central dining area with cozy tables and booths",
      tables: [
        { id: "tbl-1-1", label: "Table 1", minGuests: 2, maxGuests: 4 },
        { id: "tbl-1-2", label: "Table 2", minGuests: 2, maxGuests: 4 },
        { id: "tbl-1-3", label: "Booth 3", minGuests: 4, maxGuests: 6 },
      ],
    },
    {
      id: "zone-2",
      name: "Outdoor Patio",
      description: "Open-air garden terrace with umbrella tables",
      tables: [
        { id: "tbl-2-1", label: "Patio Table 1", minGuests: 2, maxGuests: 4 },
        { id: "tbl-2-2", label: "Patio Table 2", minGuests: 2, maxGuests: 4 },
      ],
    },
  ]);

  // Zone Creation input state
  const [customZoneName, setCustomZoneName] = useState("");
  const [customZoneDesc, setCustomZoneDesc] = useState("");
  const [showAddCustomZone, setShowAddCustomZone] = useState(false);

  // New Table Input state (tracked per zone)
  const [addingTableZoneId, setAddingTableZoneId] = useState<string | null>(null);
  const [newTableLabel, setNewTableLabel] = useState("");
  const [newTableMin, setNewTableMin] = useState(2);
  const [newTableMax, setNewTableMax] = useState(4);
  const [expandedZoneId, setExpandedZoneId] = useState<string | null>("zone-1");

  const quickZonePresets = [
    { name: "Rooftop Lounge", desc: "Elevated skyline views and cocktail high-tops", prefix: "Rooftop" },
    { name: "Bar Counter", desc: "Fast seating for singles and duos along the counter", prefix: "Bar" },
    { name: "Private VIP Dining", desc: "Secluded area for celebrations and business dinners", prefix: "VIP" },
    { name: "Garden Terrace", desc: "Lush greenery atmosphere with intimate lighting", prefix: "Garden" },
    { name: "Balcony Deck", desc: "Scenic balcony seating overlooking the street", prefix: "Deck" },
  ];

  const handleAddPresetZone = (preset: { name: string; desc: string; prefix: string }) => {
    if (zones.some((z) => z.name.toLowerCase() === preset.name.toLowerCase())) return;
    const newId = `zone-${Date.now()}`;
    setZones((prev) => [
      ...prev,
      {
        id: newId,
        name: preset.name,
        description: preset.desc,
        tables: [
          { id: `${newId}-1`, label: `${preset.prefix} 1`, minGuests: 2, maxGuests: 4 },
          { id: `${newId}-2`, label: `${preset.prefix} 2`, minGuests: 2, maxGuests: 4 },
        ],
      },
    ]);
    setExpandedZoneId(newId);
  };

  const handleAddCustomZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customZoneName.trim()) return;
    const trimmedName = customZoneName.trim();
    const newId = `zone-${Date.now()}`;
    setZones((prev) => [
      ...prev,
      {
        id: newId,
        name: trimmedName,
        description: customZoneDesc.trim() || `Seating in our ${trimmedName.toLowerCase()} area`,
        tables: [
          { id: `${newId}-1`, label: `${trimmedName.split(" ")[0]} Table 1`, minGuests: 2, maxGuests: 4 },
          { id: `${newId}-2`, label: `${trimmedName.split(" ")[0]} Booth 2`, minGuests: 2, maxGuests: 6 },
        ],
      },
    ]);
    setCustomZoneName("");
    setCustomZoneDesc("");
    setShowAddCustomZone(false);
    setExpandedZoneId(newId);
  };

  const handleDeleteZone = (zoneId: string) => {
    setZones((prev) => prev.filter((z) => z.id !== zoneId));
    if (expandedZoneId === zoneId) setExpandedZoneId(null);
  };

  const handleAddTableToZone = (zoneId: string) => {
    if (!newTableLabel.trim()) return;
    setZones((prev) =>
      prev.map((z) => {
        if (z.id !== zoneId) return z;
        return {
          ...z,
          tables: [
            ...z.tables,
            {
              id: `tbl-${Date.now()}`,
              label: newTableLabel.trim(),
              minGuests: Math.max(1, newTableMin),
              maxGuests: Math.max(newTableMin, newTableMax),
            },
          ],
        };
      })
    );
    setNewTableLabel("");
    setNewTableMin(2);
    setNewTableMax(4);
    setAddingTableZoneId(null);
  };

  const handleQuickAddTable = (zoneId: string, min: number, max: number, typeName: string) => {
    setZones((prev) =>
      prev.map((z) => {
        if (z.id !== zoneId) return z;
        const count = z.tables.length + 1;
        return {
          ...z,
          tables: [
            ...z.tables,
            {
              id: `tbl-${Date.now()}-${count}`,
              label: `${z.name.split(" ")[0]} ${typeName} ${count}`,
              minGuests: min,
              maxGuests: max,
            },
          ],
        };
      })
    );
  };

  const handleDeleteTable = (zoneId: string, tableId: string) => {
    setZones((prev) =>
      prev.map((z) => {
        if (z.id !== zoneId) return z;
        return {
          ...z,
          tables: z.tables.filter((t) => t.id !== tableId),
        };
      })
    );
  };

  const totalZonesCount = zones.length;
  const totalTablesCount = zones.reduce((acc, z) => acc + z.tables.length, 0);
  const totalMaxCapacity = zones.reduce(
    (acc, z) => acc + z.tables.reduce((tAcc, t) => tAcc + (t.maxGuests || 0), 0),
    0
  );

  // Image Upload Handlers
  const handleFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    if (uploadedPhotos.length + fileArray.length > 8) {
      setUploadError("Maximum 8 photos allowed per restaurant.");
      return;
    }

    setIsUploading(true);
    setUploadError(null);

    const formData = new FormData();
    fileArray.forEach((file) => formData.append("files", file));

    try {
      const res = await uploadVenueImages(formData);
      if (res.success && res.urls) {
        setUploadedPhotos((prev) => [...prev, ...res.urls!]);
      } else {
        setUploadError(res.error || "Failed to upload image(s).");
      }
    } catch {
      setUploadError("An error occurred during upload. Please try again.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleRemovePhoto = (indexToRemove: number) => {
    setUploadedPhotos((prev) => prev.filter((_, i) => i !== indexToRemove));
  };

  const handleSetCoverPhoto = (indexToPromote: number) => {
    setUploadedPhotos((prev) => {
      const item = prev[indexToPromote];
      const rest = prev.filter((_, i) => i !== indexToPromote);
      return [item, ...rest];
    });
  };

  const handleAddUrl = () => {
    const trimmed = photoUrl.trim();
    if (!trimmed) return;
    if (uploadedPhotos.includes(trimmed)) {
      setUploadError("This image URL has already been added.");
      return;
    }
    setUploadedPhotos((prev) => [...prev, trimmed]);
    setPhotoUrl("");
    setUploadError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    startTransition(async () => {
      const photosToSubmit = uploadedPhotos.length > 0
        ? uploadedPhotos
        : (photoUrl.trim() ? [photoUrl.trim()] : []);

      const res = await createVenueOnboarding({
        name,
        cuisine,
        city,
        address,
        description,
        vibes: selectedVibes,
        photos: photosToSubmit,
        photoUrl: photosToSubmit[0] || undefined,
        openTime,
        closeTime,
        slotDurationMinutes: slotDuration,
        selectedZones: zones.map((z) => z.name),
        configuredZones: zones.map((z) => ({
          name: z.name,
          description: z.description,
          tables: z.tables.map((t) => ({
            label: t.label,
            minGuests: t.minGuests,
            maxGuests: t.maxGuests,
          })),
        })),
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
              href={`/host/dashboard?restaurantId=${createdVenue.id}`}
              className="py-3 px-4 rounded-xl bg-tangerine-500 hover:bg-tangerine-400 text-black text-xs font-extrabold flex items-center justify-center gap-2 shadow-md shadow-tangerine-500/20"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Go to Host Floorboard</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setCreatedVenue(null);
                setStep(1);
                setName("");
                setCuisine("Specialty Coffee & Bakery");
                setCity("Seattle");
                setAddress("");
                setDescription("");
                setUploadedPhotos([]);
                setPhotoUrl("");
                setSelectedVibes(["coffee"]);
              }}
              className="py-3 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4 text-tangerine-400" />
              <span>Register Another Restaurant</span>
            </button>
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

                {/* Restaurant Vibes & Ambiance Selector */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-xs font-bold text-neutral-200 block flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-tangerine-400" />
                        <span>Restaurant Vibes & Atmosphere</span>
                      </label>
                      <span className="text-[11px] text-neutral-400">
                        Select tags describing your venue vibe so guests can discover you in vibe searches.
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-neutral-900 border border-neutral-800 text-neutral-400">
                      {selectedVibes.length}/{MAX_VIBES_PER_RESTAURANT} selected
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {AVAILABLE_VIBES.map((vibe) => {
                      const Icon = vibe.icon;
                      const isSelected = selectedVibes.includes(vibe.id);
                      return (
                        <button
                          key={vibe.id}
                          type="button"
                          onClick={() => toggleVibe(vibe.id)}
                          className={`relative p-3 rounded-xl border text-left transition-all duration-200 flex flex-col justify-between gap-1.5 ${
                            isSelected
                              ? "bg-tangerine-500/15 border-tangerine-500/80 shadow-md shadow-tangerine-500/10 ring-1 ring-tangerine-500/40"
                              : "bg-neutral-900/60 hover:bg-neutral-900 border-neutral-800 hover:border-neutral-700 text-neutral-300"
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <div className="flex items-center gap-2">
                              <div
                                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                                  isSelected
                                    ? "bg-tangerine-500 text-black font-bold"
                                    : "bg-neutral-800 text-neutral-400"
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5" />
                              </div>
                              <span
                                className={`text-xs font-bold ${
                                  isSelected ? "text-tangerine-300" : "text-white"
                                }`}
                              >
                                {vibe.label}
                              </span>
                            </div>
                            <div
                              className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all ${
                                isSelected
                                  ? "bg-tangerine-500 border-tangerine-500 text-black"
                                  : "border-neutral-700 bg-neutral-900"
                              }`}
                            >
                              {isSelected && <CheckCircle2 className="w-3 h-3 text-black stroke-[3]" />}
                            </div>
                          </div>
                          <p className="text-[10px] text-neutral-400 line-clamp-1 leading-relaxed">
                            {vibe.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Image Upload from Computer Section */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-xs font-bold text-neutral-300 block">
                        Restaurant Photos & Gallery
                      </label>
                      <span className="text-[11px] text-neutral-400">
                        Upload images from your computer (first image will be your main Cover Photo)
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold text-neutral-500">
                      {uploadedPhotos.length}/8 photos
                    </span>
                  </div>

                  {/* Hidden File Input */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        handleFiles(e.target.files);
                      }
                    }}
                  />

                  {/* Drag & Drop Upload Zone */}
                  <div
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`relative cursor-pointer p-6 sm:p-8 rounded-2xl border-2 border-dashed transition-all text-center flex flex-col items-center justify-center space-y-2.5 ${
                      dragActive
                        ? "border-tangerine-500 bg-tangerine-500/10 scale-[1.01]"
                        : "border-neutral-800 hover:border-tangerine-500/50 bg-neutral-900/50 hover:bg-neutral-900/80"
                    } ${isUploading ? "opacity-60 pointer-events-none" : ""}`}
                  >
                    <div className="w-12 h-12 rounded-2xl bg-neutral-800/80 border border-neutral-700/60 flex items-center justify-center text-tangerine-400 group-hover:scale-105 transition-transform shadow-md">
                      {isUploading ? (
                        <Loader2 className="w-6 h-6 animate-spin text-tangerine-400" />
                      ) : (
                        <Upload className="w-6 h-6" />
                      )}
                    </div>

                    <div>
                      <span className="text-xs font-bold text-white block">
                        {isUploading ? "Uploading photos from computer..." : "Click or drag restaurant photos from your computer"}
                      </span>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        Supports JPEG, PNG, WEBP, or AVIF (up to 10MB each)
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isUploading}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold border border-neutral-700 transition-colors shadow-sm pointer-events-none"
                    >
                      <Plus className="w-3.5 h-3.5 text-tangerine-400" />
                      <span>Browse Files</span>
                    </button>
                  </div>

                  {/* Upload Error Banner */}
                  {uploadError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  {/* Uploaded Photos Thumbnails Grid */}
                  {uploadedPhotos.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {uploadedPhotos.map((photo, idx) => {
                          const isCover = idx === 0;
                          return (
                            <div
                              key={photo + idx}
                              className={`group relative aspect-[4/3] rounded-xl overflow-hidden border bg-neutral-900 shadow-md ${
                                isCover ? "border-tangerine-500 ring-2 ring-tangerine-500/30" : "border-neutral-800"
                              }`}
                            >
                              <Image
                                src={photo}
                                alt={`Venue photo ${idx + 1}`}
                                fill
                                sizes="(max-width: 640px) 50vw, 25vw"
                                className="object-cover group-hover:scale-105 transition-transform duration-300"
                              />

                              {/* Gradient overlay on hover */}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40 opacity-70 group-hover:opacity-100 transition-opacity pointer-events-none" />

                              {/* Cover Badge */}
                              {isCover ? (
                                <div className="absolute top-2 left-2 z-10">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-tangerine-500 text-black text-[10px] font-black shadow-md tracking-wider uppercase">
                                    <Star className="w-2.5 h-2.5 fill-black" />
                                    Cover
                                  </span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSetCoverPhoto(idx);
                                  }}
                                  className="absolute top-2 left-2 z-10 opacity-0 group-hover:opacity-100 px-1.5 py-0.5 rounded-md bg-black/80 hover:bg-black text-neutral-200 hover:text-white text-[10px] font-medium border border-white/20 transition-all shadow-sm"
                                  title="Set as main cover photo"
                                >
                                  Make Cover
                                </button>
                              )}

                              {/* Remove Button */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemovePhoto(idx);
                                }}
                                className="absolute top-2 right-2 z-10 w-6 h-6 rounded-lg bg-black/80 hover:bg-rose-600 text-neutral-300 hover:text-white flex items-center justify-center border border-white/20 transition-colors shadow-sm"
                                aria-label="Remove photo"
                                title="Remove photo"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Optional URL Accordion / Fallback Toggle */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowUrlInput(!showUrlInput)}
                      className="text-[11px] font-semibold text-tangerine-400 hover:text-tangerine-300 hover:underline inline-flex items-center gap-1 transition-colors"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{showUrlInput ? "Hide web image URL option" : "Or add image via web URL..."}</span>
                    </button>

                    {showUrlInput && (
                      <div className="mt-2 flex items-center gap-2 animate-in fade-in duration-150">
                        <input
                          type="url"
                          value={photoUrl}
                          onChange={(e) => setPhotoUrl(e.target.value)}
                          placeholder="https://images.unsplash.com/..."
                          className="flex-1 px-4 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500"
                        />
                        <button
                          type="button"
                          onClick={handleAddUrl}
                          disabled={!photoUrl.trim()}
                          className="px-4 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold border border-neutral-700 transition-colors disabled:opacity-40"
                        >
                          Add URL
                        </button>
                      </div>
                    )}
                  </div>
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

          {/* STEP 3: Unique Seating Zones & Custom Tables */}
          {step === 3 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="border-b border-neutral-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-black text-white flex items-center gap-2">
                    <Layers className="w-5 h-5 text-tangerine-400" />
                    <span>Step 3: Unique Dining Zones & Custom Tables</span>
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Configure custom atmospheres and individual tables unique to this restaurant.
                  </p>
                </div>

                {/* Capacity Summary Badge */}
                <div className="flex items-center gap-2">
                  <div className="px-3 py-1.5 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center gap-3 text-xs">
                    <span className="text-neutral-400">
                      <strong className="text-white font-bold">{totalZonesCount}</strong> {totalZonesCount === 1 ? "Zone" : "Zones"}
                    </span>
                    <span className="text-neutral-600">•</span>
                    <span className="text-neutral-400">
                      <strong className="text-white font-bold">{totalTablesCount}</strong> {totalTablesCount === 1 ? "Table" : "Tables"}
                    </span>
                    <span className="text-neutral-600">•</span>
                    <span className="text-tangerine-400 font-bold flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {totalMaxCapacity} Seats
                    </span>
                  </div>
                </div>
              </div>

              {/* Add Zone Controls */}
              <div className="space-y-3 p-4 rounded-2xl bg-neutral-900/60 border border-neutral-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-bold text-neutral-300 flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-tangerine-400" />
                    Add More Dining Zones:
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddCustomZone(!showAddCustomZone)}
                    className="text-xs font-bold text-tangerine-400 hover:text-tangerine-300 transition-colors flex items-center gap-1 self-start sm:self-auto"
                  >
                    {showAddCustomZone ? "Cancel Custom Zone" : "+ Add Custom Named Zone"}
                  </button>
                </div>

                {/* Quick Preset Buttons */}
                <div className="flex items-center gap-2 flex-wrap pt-1">
                  {quickZonePresets.map((preset) => {
                    const isAdded = zones.some((z) => z.name.toLowerCase() === preset.name.toLowerCase());
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        disabled={isAdded}
                        onClick={() => handleAddPresetZone(preset)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                          isAdded
                            ? "bg-neutral-900 text-neutral-500 border border-neutral-850 cursor-not-allowed opacity-60"
                            : "bg-neutral-850 hover:bg-neutral-800 text-neutral-200 hover:text-white border border-neutral-750 hover:border-neutral-700 shadow-sm"
                        }`}
                      >
                        <Plus className="w-3 h-3 text-tangerine-400" />
                        <span>{preset.name}</span>
                        {isAdded && <span className="text-[10px] text-emerald-400">✓</span>}
                      </button>
                    );
                  })}
                </div>

                {/* Custom Zone Form */}
                {showAddCustomZone && (
                  <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3 animate-in fade-in duration-150">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-400 mb-1">
                          Zone Name *
                        </label>
                        <input
                          type="text"
                          value={customZoneName}
                          onChange={(e) => setCustomZoneName(e.target.value)}
                          placeholder="e.g. Sea View Terrace, VIP Wine Cellar"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-900 border border-neutral-800 text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-tangerine-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-400 mb-1">
                          Zone Atmosphere / Description
                        </label>
                        <input
                          type="text"
                          value={customZoneDesc}
                          onChange={(e) => setCustomZoneDesc(e.target.value)}
                          placeholder="e.g. Private secluded booths with ambient lighting"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-900 border border-neutral-800 text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-tangerine-500"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddCustomZone(false)}
                        className="px-3 py-1.5 rounded-lg text-xs text-neutral-400 hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleAddCustomZone}
                        disabled={!customZoneName.trim()}
                        className="px-4 py-1.5 rounded-lg bg-tangerine-500 hover:bg-tangerine-400 text-black font-bold text-xs disabled:opacity-50"
                      >
                        Add This Zone
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Active Zones List & Table Customizers */}
              <div className="space-y-4">
                {zones.length === 0 && (
                  <div className="p-8 text-center rounded-2xl bg-neutral-950 border border-neutral-800 text-neutral-400 text-xs space-y-2">
                    <AlertCircle className="w-6 h-6 text-amber-400 mx-auto" />
                    <p className="font-bold text-white">No Dining Zones Defined</p>
                    <p>Please add at least one zone above to configure seating for your restaurant.</p>
                  </div>
                )}

                {zones.map((zone) => {
                  const isExpanded = expandedZoneId === zone.id;
                  const zoneCapacity = zone.tables.reduce((acc, t) => acc + (t.maxGuests || 0), 0);

                  return (
                    <div
                      key={zone.id}
                      className="rounded-2xl border border-neutral-800 bg-neutral-950/70 overflow-hidden shadow-lg transition-all"
                    >
                      {/* Zone Header Ribbon */}
                      <div className="p-4 flex items-center justify-between gap-3 bg-neutral-900/40">
                        <div
                          className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                          onClick={() => setExpandedZoneId(isExpanded ? null : zone.id)}
                        >
                          <div className="w-8 h-8 rounded-xl bg-tangerine-500/10 border border-tangerine-500/30 flex items-center justify-center text-tangerine-400 flex-shrink-0">
                            <Layers className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-bold text-white text-sm truncate">{zone.name}</h4>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-800 border border-neutral-700 text-neutral-300">
                                {zone.tables.length} {zone.tables.length === 1 ? "Table" : "Tables"}
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                {zoneCapacity} Seats
                              </span>
                            </div>
                            <p className="text-[11px] text-neutral-400 truncate mt-0.5">{zone.description}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => handleDeleteZone(zone.id)}
                            className="p-2 rounded-xl text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                            title="Delete this zone"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedZoneId(isExpanded ? null : zone.id)}
                            className="p-2 rounded-xl text-neutral-400 hover:text-white transition-colors"
                          >
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Zone Body: Tables Configuration */}
                      {isExpanded && (
                        <div className="p-4 space-y-4 border-t border-neutral-800/80 bg-neutral-950/40">
                          {/* Current Tables Badges */}
                          <div>
                            <div className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-2">
                              Tables Configured in {zone.name}:
                            </div>

                            {zone.tables.length === 0 ? (
                              <p className="text-xs text-neutral-500 italic">No tables inside this zone yet.</p>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                {zone.tables.map((table) => (
                                  <div
                                    key={table.id}
                                    className="p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-between gap-2 group hover:border-neutral-700 transition-colors"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold text-white truncate">{table.label}</div>
                                      <div className="text-[10px] text-neutral-400 flex items-center gap-1">
                                        <Users className="w-3 h-3 text-neutral-500" />
                                        <span>{table.minGuests} – {table.maxGuests} Guests</span>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteTable(zone.id, table.id)}
                                      className="p-1 rounded-lg text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                                      title="Remove table"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Table Addition Bar */}
                          <div className="pt-2 border-t border-neutral-850 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            {/* Quick Add Presets */}
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] text-neutral-500 font-semibold">Quick Add:</span>
                              <button
                                type="button"
                                onClick={() => handleQuickAddTable(zone.id, 2, 2, "2-Top")}
                                className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 text-[11px] font-medium text-neutral-300 hover:text-white"
                              >
                                + 2-Top Table
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickAddTable(zone.id, 2, 4, "Table")}
                                className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 text-[11px] font-medium text-neutral-300 hover:text-white"
                              >
                                + 4-Top Table
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickAddTable(zone.id, 4, 6, "Booth")}
                                className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 text-[11px] font-medium text-neutral-300 hover:text-white"
                              >
                                + 6-Top Booth
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setAddingTableZoneId(addingTableZoneId === zone.id ? null : zone.id);
                                setNewTableLabel(`${zone.name.split(" ")[0]} Table ${zone.tables.length + 1}`);
                              }}
                              className="text-xs font-bold text-tangerine-400 hover:text-tangerine-300 self-start sm:self-auto flex items-center gap-1"
                            >
                              {addingTableZoneId === zone.id ? "Close Form" : "+ Custom Table Label"}
                            </button>
                          </div>

                          {/* Custom Table Form */}
                          {addingTableZoneId === zone.id && (
                            <div className="p-3 rounded-xl bg-black border border-neutral-800 space-y-3 animate-in fade-in duration-150">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div>
                                  <label className="block text-[10px] font-bold text-neutral-400 mb-1">
                                    Table Label *
                                  </label>
                                  <input
                                    type="text"
                                    value={newTableLabel}
                                    onChange={(e) => setNewTableLabel(e.target.value)}
                                    placeholder="e.g. Window Booth 4"
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-tangerine-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-neutral-400 mb-1">
                                    Min Guests
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={20}
                                    value={newTableMin}
                                    onChange={(e) => setNewTableMin(Math.max(1, Number(e.target.value)))}
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-neutral-400 mb-1">
                                    Max Capacity
                                  </label>
                                  <input
                                    type="number"
                                    min={newTableMin}
                                    max={50}
                                    value={newTableMax}
                                    onChange={(e) => setNewTableMax(Math.max(newTableMin, Number(e.target.value)))}
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500"
                                  />
                                </div>
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setAddingTableZoneId(null)}
                                  className="px-3 py-1 rounded-lg text-xs text-neutral-400 hover:text-white"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAddTableToZone(zone.id)}
                                  disabled={!newTableLabel.trim()}
                                  className="px-3.5 py-1 rounded-lg bg-tangerine-500 hover:bg-tangerine-400 text-black font-bold text-xs disabled:opacity-50"
                                >
                                  Save Table
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Floor Plan Tip */}
              <div className="p-4 rounded-2xl bg-neutral-900/70 border border-neutral-800 text-xs text-neutral-400 flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-tangerine-400 flex-shrink-0" />
                <span>
                  Every restaurant has its own unique, isolated floor plan. You can also reconfigure, add, or toggle tables for maintenance at any time from your <strong>Floor & Table Builder</strong>.
                </span>
              </div>

              {/* Form Navigation Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-neutral-850">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2.5 rounded-xl bg-neutral-900 text-neutral-400 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  disabled={isPending || totalZonesCount === 0 || totalTablesCount === 0}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-xs font-black flex items-center gap-2 shadow-lg shadow-tangerine-500/20 disabled:opacity-50 active:scale-95 transition-all"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Submitting Registration...</span>
                    </>
                  ) : (
                    <span>Submit Venue for Approval</span>
                  )}
                </button>
              </div>
            </div>
          )}

        </form>
      )}

    </div>
  );
}