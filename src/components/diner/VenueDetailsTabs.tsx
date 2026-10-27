"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { submitRestaurantReview } from "@/app/actions/review-actions";
import { useToast } from "@/components/ui/ToastProvider";
import {
  UtensilsCrossed,
  ShieldCheck,
  Star,
  Car,
  Dog,
  Wine,
  Shirt,
  HelpCircle,
  ChevronDown,
  Sparkles,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  Check,
  Filter,
} from "lucide-react";

export interface MenuItemData {
  id: string;
  name: string;
  description: string | null;
  price: number;
  photoUrl: string | null;
  ingredients: string | null;
  isVegetarian: boolean;
  isVegan: boolean;
  isHalal: boolean;
  isGlutenFree: boolean;
  isDairyFree: boolean;
  isPeanutFree: boolean;
  isAvailable: boolean;
  menuCategoryId: string;
}

export interface MenuCategoryData {
  id: string;
  name: string;
  menuItems: MenuItemData[];
}

export interface PolicyData {
  hasParking: boolean;
  parkingDetails: string | null;
  isPetFriendly: boolean;
  petPolicyDetails: string | null;
  corkageFeeAllowed: boolean;
  corkageFeeDetails: string | null;
  dressCode: string;
  faqs: { q: string; a: string }[];
}

export interface ReviewData {
  id: string;
  rating: number;
  comment: string;
  confirmedVibes: string; // JSON array
  createdAt: string | Date;
  user: {
    name: string;
    avatarUrl: string | null;
  };
}

interface VenueDetailsTabsProps {
  restaurantId: string;
  categories: MenuCategoryData[];
  policy: PolicyData | null;
  reviews: ReviewData[];
  currentUser: { id: string; name: string; email: string } | null;
}

const POPULAR_VIBES = [
  "Romantic Date",
  "Sunset View",
  "Cozy Ambiance",
  "Business Friendly",
  "Family Dinner",
  "Great Cocktails",
  "Quiet & Calm",
  "Lively & Music",
];

export default function VenueDetailsTabs({
  restaurantId,
  categories,
  policy,
  reviews: initialReviews,
  currentUser,
}: VenueDetailsTabsProps) {
  const [activeTab, setActiveTab] = useState<"menu" | "policy" | "reviews">("menu");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [dietaryFilter, setDietaryFilter] = useState<string>("ALL");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  // Reviews State
  const [reviews, setReviews] = useState<ReviewData[]>(initialReviews);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [selectedVibes, setSelectedVibes] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();
  const [reviewMessage, setReviewMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [showReviewForm, setShowReviewForm] = useState(false);

  // Total items calculation
  const allItems = categories.flatMap((c) => c.menuItems);

  // Filtered Items
  const displayedItems = allItems.filter((item) => {
    const matchesCategory =
      selectedCategory === "ALL" || item.menuCategoryId === selectedCategory;

    let matchesDiet = true;
    if (dietaryFilter === "VEG") matchesDiet = item.isVegetarian || item.isVegan;
    if (dietaryFilter === "VEGAN") matchesDiet = item.isVegan;
    if (dietaryFilter === "HALAL") matchesDiet = item.isHalal;
    if (dietaryFilter === "GF") matchesDiet = item.isGlutenFree;

    return matchesCategory && matchesDiet;
  });

  // Average Rating
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  // Aggregate Confirmed Vibes
  const vibeCounts: Record<string, number> = {};
  reviews.forEach((r) => {
    try {
      const parsed: string[] = JSON.parse(r.confirmedVibes || "[]");
      parsed.forEach((v) => {
        vibeCounts[v] = (vibeCounts[v] || 0) + 1;
      });
    } catch {
      // ignore parse error
    }
  });

  const toggleVibe = (vibe: string) => {
    setSelectedVibes((prev) =>
      prev.includes(vibe) ? prev.filter((v) => v !== vibe) : [...prev, vibe]
    );
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    startTransition(async () => {
      const res = await submitRestaurantReview({
        restaurantId,
        rating,
        comment,
        confirmedVibes: selectedVibes,
      });

      if (res.success && res.review) {
        toast.success("Thank you for your valuable feedback!", "Review Published ⭐");
        setReviewMessage({ type: "success", text: "Thank you! Your review has been published." });
        setReviews((prev) => [
          {
            ...res.review!,
            user: { name: currentUser.name, avatarUrl: null },
          },
          ...prev,
        ]);
        setComment("");
        setSelectedVibes([]);
        setShowReviewForm(false);
      } else {
        toast.error(res.error || "Failed to submit review.", "Review Failed");
        setReviewMessage({
          type: "error",
          text: res.error || "Failed to submit review.",
        });
      }
    });
  };

  return (
    <div className="pt-6 border-t border-neutral-800 space-y-6">
      {/* ─────────────────────────────────────────────────────────────
          TABS NAVIGATION HEADER
      ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 border-b border-neutral-800/80 pb-3 overflow-x-auto scrollbar-none">
        {/* Menu Tab Button */}
        <button
          onClick={() => setActiveTab("menu")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
            activeTab === "menu"
              ? "bg-gradient-to-r from-tangerine-500 to-orange-500 text-black shadow-md shadow-tangerine-500/20"
              : "bg-neutral-900/80 text-neutral-400 hover:text-white hover:bg-neutral-800 border border-neutral-800"
          }`}
        >
          <UtensilsCrossed className="w-4 h-4" />
          <span>Food Menu</span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/20 font-black">
            {allItems.length}
          </span>
        </button>

        {/* Policies Tab Button */}
        <button
          onClick={() => setActiveTab("policy")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
            activeTab === "policy"
              ? "bg-gradient-to-r from-tangerine-500 to-orange-500 text-black shadow-md shadow-tangerine-500/20"
              : "bg-neutral-900/80 text-neutral-400 hover:text-white hover:bg-neutral-800 border border-neutral-800"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Policies & Amenities</span>
        </button>

        {/* Reviews Tab Button */}
        <button
          onClick={() => setActiveTab("reviews")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
            activeTab === "reviews"
              ? "bg-gradient-to-r from-tangerine-500 to-orange-500 text-black shadow-md shadow-tangerine-500/20"
              : "bg-neutral-900/80 text-neutral-400 hover:text-white hover:bg-neutral-800 border border-neutral-800"
          }`}
        >
          <Star className="w-4 h-4" />
          <span>Reviews & Real Vibes</span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/20 font-black">
            {reviews.length} {avgRating && `(${avgRating}★)`}
          </span>
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TAB 1: FOOD MENU & INGREDIENTS
      ───────────────────────────────────────────────────────────── */}
      {activeTab === "menu" && (
        <div className="space-y-6">
          {allItems.length === 0 ? (
            <div className="py-12 text-center space-y-2 bg-neutral-900/30 border border-neutral-800/60 rounded-3xl">
              <UtensilsCrossed className="w-8 h-8 text-neutral-600 mx-auto" />
              <p className="text-sm font-bold text-white">Menu in Preparation</p>
              <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                This restaurant has not published its food courses yet. Check back soon!
              </p>
            </div>
          ) : (
            <>
              {/* Category Pills & Dietary Filters */}
              <div className="space-y-3">
                {/* Course categories */}
                <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
                  <button
                    onClick={() => setSelectedCategory("ALL")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                      selectedCategory === "ALL"
                        ? "bg-neutral-100 text-black shadow"
                        : "bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800"
                    }`}
                  >
                    All Courses ({allItems.length})
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                        selectedCategory === cat.id
                          ? "bg-neutral-100 text-black shadow"
                          : "bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800"
                      }`}
                    >
                      {cat.name} ({cat.menuItems.length})
                    </button>
                  ))}
                </div>

                {/* Quick Dietary toggles */}
                <div className="flex items-center gap-1.5 text-[11px] text-neutral-400 overflow-x-auto scrollbar-none">
                  <span className="flex items-center gap-1 text-neutral-500 shrink-0">
                    <Filter className="w-3 h-3" /> Filter:
                  </span>
                  {[
                    { id: "ALL", label: "All Items" },
                    { id: "VEG", label: "🌱 Vegetarian" },
                    { id: "VEGAN", label: "🌿 Vegan" },
                    { id: "HALAL", label: "🥩 Halal" },
                    { id: "GF", label: "🌾 Gluten-Free" },
                  ].map((d) => (
                    <button
                      key={d.id}
                      onClick={() => setDietaryFilter(d.id)}
                      className={`px-2.5 py-1 rounded-lg font-semibold transition-all whitespace-nowrap ${
                        dietaryFilter === d.id
                          ? "bg-tangerine-500/20 text-tangerine-400 border border-tangerine-500/30"
                          : "hover:text-white"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Items List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {displayedItems.length === 0 ? (
                  <p className="text-xs text-neutral-500 italic py-6 col-span-2 text-center">
                    No food items match the selected filter.
                  </p>
                ) : (
                  displayedItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl bg-neutral-900/60 border border-neutral-800/90 hover:border-neutral-700 transition-all flex gap-3.5"
                    >
                      {item.photoUrl && (
                        <div className="relative w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-neutral-950 border border-neutral-800">
                          <Image
                            src={item.photoUrl}
                            alt={item.name}
                            fill
                            className="object-cover"
                          />
                        </div>
                      )}

                      <div className="flex-1 space-y-1.5 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-black text-white truncate">{item.name}</h4>
                          <span className="text-xs font-black text-emerald-400 shrink-0">
                            LKR {item.price.toLocaleString()}
                          </span>
                        </div>

                        {item.description && (
                          <p className="text-xs text-neutral-400 line-clamp-2 leading-relaxed">
                            {item.description}
                          </p>
                        )}

                        {item.ingredients && (
                          <p className="text-[11px] text-neutral-400">
                            <span className="font-semibold text-neutral-300">Ingredients:</span>{" "}
                            {item.ingredients}
                          </p>
                        )}

                        {/* Dietary Badges */}
                        <div className="flex items-center gap-1.5 flex-wrap pt-1">
                          {item.isVegetarian && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                              🌱 Veg
                            </span>
                          )}
                          {item.isVegan && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                              🌿 Vegan
                            </span>
                          )}
                          {item.isHalal && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-bold">
                              🥩 Halal
                            </span>
                          )}
                          {item.isGlutenFree && (
                            <span className="px-2 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/20 text-sky-400 text-[10px] font-bold">
                              🌾 GF
                            </span>
                          )}
                          {item.isDairyFree && (
                            <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-bold">
                              🥛 DF
                            </span>
                          )}
                          {item.isPeanutFree && (
                            <span className="px-2 py-0.5 rounded-md bg-neutral-800 border border-neutral-700 text-neutral-300 text-[10px] font-bold">
                              🚫🥜 Peanut-Free
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 2: POLICIES, AMENITIES & FAQS
      ───────────────────────────────────────────────────────────── */}
      {activeTab === "policy" && (
        <div className="space-y-6">
          {/* Policy Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Parking */}
            <div className="p-4 rounded-2xl bg-neutral-900/60 border border-neutral-800 space-y-2">
              <div className="flex items-center gap-2.5">
                <Car className="w-4 h-4 text-sky-400" />
                <h4 className="text-sm font-bold text-white">Parking</h4>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ml-auto ${
                    policy?.hasParking
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "bg-neutral-800 text-neutral-400"
                  }`}
                >
                  {policy?.hasParking ? "Available" : "Not Provided"}
                </span>
              </div>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {policy?.parkingDetails ||
                  (policy?.hasParking
                    ? "Dedicated parking space available for diners."
                    : "Street parking only.")}
              </p>
            </div>

            {/* Pet Friendly */}
            <div className="p-4 rounded-2xl bg-neutral-900/60 border border-neutral-800 space-y-2">
              <div className="flex items-center gap-2.5">
                <Dog className="w-4 h-4 text-amber-400" />
                <h4 className="text-sm font-bold text-white">Pet-Friendly</h4>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ml-auto ${
                    policy?.isPetFriendly
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "bg-neutral-800 text-neutral-400"
                  }`}
                >
                  {policy?.isPetFriendly ? "Pets Welcome" : "No Pets"}
                </span>
              </div>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {policy?.petPolicyDetails ||
                  (policy?.isPetFriendly
                    ? "Well-behaved pets allowed in designated seating zones."
                    : "Pets are not permitted inside the restaurant premises.")}
              </p>
            </div>

            {/* Corkage Fee (BYOB) */}
            <div className="p-4 rounded-2xl bg-neutral-900/60 border border-neutral-800 space-y-2">
              <div className="flex items-center gap-2.5">
                <Wine className="w-4 h-4 text-rose-400" />
                <h4 className="text-sm font-bold text-white">Corkage / BYOB</h4>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ml-auto ${
                    policy?.corkageFeeAllowed
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "bg-neutral-800 text-neutral-400"
                  }`}
                >
                  {policy?.corkageFeeAllowed ? "Allowed" : "Not Allowed"}
                </span>
              </div>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {policy?.corkageFeeDetails ||
                  (policy?.corkageFeeAllowed
                    ? "Corkage charges apply for outside beverages."
                    : "Outside food and alcoholic beverages are strictly not allowed.")}
              </p>
            </div>

            {/* Dress Code */}
            <div className="p-4 rounded-2xl bg-neutral-900/60 border border-neutral-800 space-y-2">
              <div className="flex items-center gap-2.5">
                <Shirt className="w-4 h-4 text-emerald-400" />
                <h4 className="text-sm font-bold text-white">Dress Code</h4>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full ml-auto bg-neutral-800 text-tangerine-300 border border-neutral-700">
                  {policy?.dressCode || "Casual"}
                </span>
              </div>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {policy?.dressCode === "Formal"
                  ? "Formal attire required. Elegant shoes and collared shirts recommended."
                  : policy?.dressCode === "Smart Casual"
                  ? "Smart casual dining. Collared shirts or smart tees; no beach wear or flip-flops."
                  : "Casual everyday wear. Comfortable attire is welcomed."}
              </p>
            </div>
          </div>

          {/* FAQs Accordion */}
          {policy?.faqs && policy.faqs.length > 0 && (
            <div className="space-y-3 pt-2">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-purple-400" />
                <span>Frequently Asked Questions</span>
              </h4>
              <div className="space-y-2">
                {policy.faqs.map((faq, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-neutral-900/50 border border-neutral-800 overflow-hidden"
                  >
                    <button
                      onClick={() => setOpenFaqIndex(openFaqIndex === idx ? null : idx)}
                      className="w-full p-4 text-left flex items-center justify-between gap-3 text-xs sm:text-sm font-bold text-white hover:text-tangerine-400 transition-colors"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          openFaqIndex === idx ? "rotate-180 text-tangerine-400" : "text-neutral-500"
                        }`}
                      />
                    </button>
                    {openFaqIndex === idx && (
                      <div className="px-4 pb-4 pt-1 text-xs text-neutral-300 leading-relaxed border-t border-neutral-800/50">
                        {faq.a}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 3: REVIEWS & REAL VIBES
      ───────────────────────────────────────────────────────────── */}
      {activeTab === "reviews" && (
        <div className="space-y-6">
          {/* Rating Summary & Confirmed Vibes */}
          <div className="p-5 rounded-3xl bg-neutral-900/60 border border-neutral-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3.5 rounded-2xl bg-tangerine-500/10 border border-tangerine-500/30 text-center">
                <div className="text-3xl font-black text-tangerine-400">
                  {avgRating || "5.0"}
                </div>
                <div className="flex items-center justify-center gap-0.5 text-amber-400 mt-1">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3 h-3 fill-amber-400" />
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-base font-bold text-white">Diner Ratings & Vibe</h4>
                <p className="text-xs text-neutral-400">
                  Based on {reviews.length} authentic diner feedback entries.
                </p>
              </div>
            </div>

            {/* Leave a review button */}
            {currentUser ? (
              <button
                onClick={() => setShowReviewForm(!showReviewForm)}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-tangerine-500/20"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{showReviewForm ? "Cancel Review" : "Write a Review"}</span>
              </button>
            ) : (
              <p className="text-xs text-neutral-500 italic">
                Sign in to leave a review and tag restaurant vibes.
              </p>
            )}
          </div>

          {/* Confirmed Real Vibes from guests */}
          {Object.keys(vibeCounts).length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-neutral-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-tangerine-400" />
                <span>Real Atmosphere Tagged by Diners:</span>
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {Object.entries(vibeCounts).map(([vibe, count]) => (
                  <span
                    key={vibe}
                    className="px-3 py-1 rounded-full bg-tangerine-500/10 border border-tangerine-500/20 text-tangerine-300 text-xs font-semibold flex items-center gap-1"
                  >
                    <span>✨ {vibe}</span>
                    <span className="text-[10px] font-black text-neutral-400">({count})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Feedback message */}
          {reviewMessage && (
            <div
              className={`p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                reviewMessage.type === "success"
                  ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
                  : "bg-rose-500/10 border border-rose-500/20 text-rose-400"
              }`}
            >
              {reviewMessage.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{reviewMessage.text}</span>
            </div>
          )}

          {/* Review Submission Form */}
          {showReviewForm && currentUser && (
            <form
              onSubmit={handleReviewSubmit}
              className="p-5 rounded-3xl bg-neutral-900 border border-neutral-700/80 space-y-4 shadow-xl"
            >
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-400" />
                <span>Rate Your Dining Experience</span>
              </h4>

              {/* Star Picker */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-neutral-400">Rating:</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setRating(s)}
                      className="p-1 hover:scale-125 transition-transform"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          s <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-neutral-600"
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <span className="text-xs font-black text-amber-400 ml-1">{rating} Stars</span>
              </div>

              {/* Review Comment */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-neutral-300">Your Review *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Tell other diners about the food, service, view and table ambiance..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="w-full bg-neutral-950 border border-neutral-700 text-xs text-white p-3 rounded-xl outline-none focus:border-tangerine-500"
                />
              </div>

              {/* Tag Real Vibes */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-neutral-300 block">
                  Tag Confirmed Vibes (What did you experience?):
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {POPULAR_VIBES.map((vibe) => {
                    const isSelected = selectedVibes.includes(vibe);
                    return (
                      <button
                        key={vibe}
                        type="button"
                        onClick={() => toggleVibe(vibe)}
                        className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all flex items-center gap-1 ${
                          isSelected
                            ? "bg-tangerine-500 text-black font-bold shadow"
                            : "bg-neutral-950 text-neutral-400 border border-neutral-800 hover:text-white"
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                        <span>{vibe}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReviewForm(false)}
                  className="px-4 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-bold hover:bg-neutral-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending || !comment.trim()}
                  className="px-5 py-2 rounded-xl bg-tangerine-500 hover:bg-tangerine-400 text-black text-xs font-black disabled:opacity-50"
                >
                  {isPending ? "Submitting..." : "Submit Review"}
                </button>
              </div>
            </form>
          )}

          {/* Reviews List */}
          {reviews.length === 0 ? (
            <p className="text-xs text-neutral-500 italic py-8 text-center bg-neutral-900/20 rounded-2xl border border-neutral-800/40">
              No reviews yet. Be the first to dine here and share your experience!
            </p>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => {
                let vibes: string[] = [];
                try {
                  vibes = JSON.parse(rev.confirmedVibes || "[]");
                } catch {
                  vibes = [];
                }

                return (
                  <div
                    key={rev.id}
                    className="p-4 rounded-2xl bg-neutral-900/50 border border-neutral-800 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-tangerine-500/20 border border-tangerine-500/30 flex items-center justify-center text-tangerine-400 font-bold text-xs">
                          {rev.user.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h5 className="text-xs font-bold text-white">{rev.user.name}</h5>
                          <span className="text-[10px] text-neutral-500">
                            {new Date(rev.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      {/* Stars */}
                      <div className="flex items-center gap-0.5 text-amber-400">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3 h-3 ${
                              i < rev.rating ? "fill-amber-400" : "text-neutral-700"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <p className="text-xs text-neutral-300 leading-relaxed">{rev.comment}</p>

                    {/* Vibe tags on this review */}
                    {vibes.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        {vibes.map((v, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded-md bg-neutral-950 border border-neutral-800 text-[10px] text-neutral-400 font-semibold"
                          >
                            ✨ {v}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
