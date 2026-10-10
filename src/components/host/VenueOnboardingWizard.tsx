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
  Star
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