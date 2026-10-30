"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useToast } from "@/components/ui/ToastProvider";
import {
  createMenuCategory,
  deleteMenuCategory,
  saveMenuItem,
  deleteMenuItem,
  saveRestaurantPolicies,
  MenuItemInput,
} from "@/app/actions/menu-actions";
import {
  UtensilsCrossed,
  ShieldCheck,
  Plus,
  Trash2,
  Edit2,
  X,
  Car,
  Dog,
  Wine,
  Shirt,
  HelpCircle,
  AlertCircle,
  Save,
  CheckCircle2,
} from "lucide-react";

export interface CategoryWithItems {
  id: string;
  name: string;
  menuItems: {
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
  }[];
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

interface HostMenuPolicyManagerProps {
  restaurantId: string;
  restaurantName: string;
  initialCategories: CategoryWithItems[];
  initialPolicy: PolicyData | null;
}

export default function HostMenuPolicyManager({
  restaurantId,
  restaurantName,
  initialCategories,
  initialPolicy,
}: HostMenuPolicyManagerProps) {
  const [activeTab, setActiveTab] = useState<"menu" | "policy">("menu");
  const [categories, setCategories] = useState<CategoryWithItems[]>(initialCategories);
  const [newCatName, setNewCatName] = useState("");
  const [isAddingCat, setIsAddingCat] = useState(false);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modal State for Add / Edit Menu Item
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Partial<MenuItemInput> | null>(null);

  // Policy Form State
  const [hasParking, setHasParking] = useState(initialPolicy?.hasParking || false);
  const [parkingDetails, setParkingDetails] = useState(initialPolicy?.parkingDetails || "");
  const [isPetFriendly, setIsPetFriendly] = useState(initialPolicy?.isPetFriendly || false);
  const [petPolicyDetails, setPetPolicyDetails] = useState(initialPolicy?.petPolicyDetails || "");
  const [corkageFeeAllowed, setCorkageFeeAllowed] = useState(initialPolicy?.corkageFeeAllowed || false);
  const [corkageFeeDetails, setCorkageFeeDetails] = useState(initialPolicy?.corkageFeeDetails || "");
  const [dressCode, setDressCode] = useState(initialPolicy?.dressCode || "Casual");
  const [faqs, setFaqs] = useState<{ q: string; a: string }[]>(initialPolicy?.faqs || []);

  const showFeedback = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    if (type === "success") {
      toast.success(message);
    } else {
      toast.error(message);
    }
    setTimeout(() => setFeedback(null), 4000);
  };

  // ─────────────────────────────────────────────────────────
  // CATEGORY HANDLERS
  // ─────────────────────────────────────────────────────────
  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    startTransition(async () => {
      const res = await createMenuCategory({ restaurantId, name: newCatName });
      if (res.success && res.category) {
        setCategories((prev) => [...prev, { ...res.category!, menuItems: [] }]);
        setNewCatName("");
        setIsAddingCat(false);
        showFeedback("success", "Category created successfully!");
      } else {
        showFeedback("error", res.error || "Failed to create category");
      }
    });
  };

  const handleDeleteCategory = (catId: string) => {
    if (!confirm("Are you sure? All items inside this category will be removed.")) return;

    startTransition(async () => {
      const res = await deleteMenuCategory({ categoryId: catId, restaurantId });
      if (res.success) {
        setCategories((prev) => prev.filter((c) => c.id !== catId));
        showFeedback("success", "Category deleted.");
      } else {
        showFeedback("error", res.error || "Failed to delete category");
      }
    });
  };

  // ─────────────────────────────────────────────────────────
  // ITEM MODAL HANDLERS
  // ─────────────────────────────────────────────────────────
  const openAddItemModal = (catId: string) => {
    setEditingItem({
      restaurantId,
      menuCategoryId: catId,
      name: "",
      description: "",
      price: 0,
      ingredients: "",
      photoUrl: "",
      isVegetarian: false,
      isVegan: false,
      isHalal: false,
      isGlutenFree: false,
      isDairyFree: false,
      isPeanutFree: true,
      isAvailable: true,
    });
    setItemModalOpen(true);
  };

  const openEditItemModal = (item: CategoryWithItems["menuItems"][0]) => {
    setEditingItem({
      id: item.id,
      restaurantId,
      menuCategoryId: item.menuCategoryId,
      name: item.name,
      description: item.description || "",
      price: item.price,
      ingredients: item.ingredients || "",
      photoUrl: item.photoUrl || "",
      isVegetarian: item.isVegetarian,
      isVegan: item.isVegan,
      isHalal: item.isHalal,
      isGlutenFree: item.isGlutenFree,
      isDairyFree: item.isDairyFree,
      isPeanutFree: item.isPeanutFree,
      isAvailable: item.isAvailable,
    });
    setItemModalOpen(true);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editingItem.name?.trim()) return;

    startTransition(async () => {
      const res = await saveMenuItem(editingItem as MenuItemInput);
      if (res.success && res.item) {
        const saved = res.item;
        setCategories((prev) =>
          prev.map((cat) => {
            if (cat.id !== saved.menuCategoryId) {
              // If moved across categories
              return {
                ...cat,
                menuItems: cat.menuItems.filter((i) => i.id !== saved.id),
              };
            }
            const exists = cat.menuItems.some((i) => i.id === saved.id);
            if (exists) {
              return {
                ...cat,
                menuItems: cat.menuItems.map((i) => (i.id === saved.id ? saved : i)),
              };
            } else {
              return {
                ...cat,
                menuItems: [...cat.menuItems, saved],
              };
            }
          })
        );
        setItemModalOpen(false);
        setEditingItem(null);
        showFeedback("success", "Menu item saved successfully!");
      } else {
        showFeedback("error", res.error || "Failed to save menu item");
      }
    });
  };

  const handleDeleteItem = (itemId: string, catId: string) => {
    if (!confirm("Delete this food item?")) return;

    startTransition(async () => {
      const res = await deleteMenuItem({ itemId, restaurantId });
      if (res.success) {
        setCategories((prev) =>
          prev.map((cat) =>
            cat.id === catId
              ? { ...cat, menuItems: cat.menuItems.filter((i) => i.id !== itemId) }
              : cat
          )
        );
        showFeedback("success", "Item deleted.");
      } else {
        showFeedback("error", res.error || "Failed to delete item");
      }
    });
  };

  // ─────────────────────────────────────────────────────────
  // POLICY & FAQ HANDLERS
  // ─────────────────────────────────────────────────────────
  const handleAddFaq = () => {
    setFaqs((prev) => [...prev, { q: "", a: "" }]);
  };

  const handleFaqChange = (index: number, field: "q" | "a", value: string) => {
    setFaqs((prev) => {
      const updated = [...prev];
      updated[index][field] = value;
      return updated;
    });
  };

  const handleRemoveFaq = (index: number) => {
    setFaqs((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSavePolicies = (e: React.FormEvent) => {
    e.preventDefault();

    startTransition(async () => {
      const res = await saveRestaurantPolicies({
        restaurantId,
        hasParking,
        parkingDetails,
        isPetFriendly,
        petPolicyDetails,
        corkageFeeAllowed,
        corkageFeeDetails,
        dressCode,
        faqs: faqs.filter((f) => f.q.trim() && f.a.trim()),
      });

      if (res.success) {
        showFeedback("success", "Policies & FAQs updated successfully!");
      } else {
        showFeedback("error", res.error || "Failed to save policies");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl flex items-center gap-3 text-sm font-semibold transition-all shadow-lg ${
            feedback.type === "success"
              ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400"
              : "bg-rose-500/15 border border-rose-500/30 text-rose-400"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-3 border-b border-neutral-800 pb-4">
        <button
          onClick={() => setActiveTab("menu")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
            activeTab === "menu"
              ? "bg-gradient-to-r from-tangerine-500 to-orange-500 text-black shadow-lg shadow-tangerine-500/20"
              : "bg-neutral-900 text-neutral-400 hover:text-white hover:bg-neutral-800 border border-neutral-800"
          }`}
        >
          <UtensilsCrossed className="w-4 h-4" />
          <span>Food Menu & Ingredients</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-black/20">
            {categories.reduce((acc, c) => acc + c.menuItems.length, 0)}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("policy")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
            activeTab === "policy"
              ? "bg-gradient-to-r from-tangerine-500 to-orange-500 text-black shadow-lg shadow-tangerine-500/20"
              : "bg-neutral-900 text-neutral-400 hover:text-white hover:bg-neutral-800 border border-neutral-800"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Policies, Amenities & FAQs</span>
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TAB 1: FOOD MENU & INGREDIENTS
      ───────────────────────────────────────────────────────────── */}
      {activeTab === "menu" && (
        <div className="space-y-6">
          {/* Add Category Section */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-3xl bg-neutral-900/50 border border-neutral-800">
            <div>
              <h3 className="text-base font-bold text-white">Menu Categories</h3>
              <p className="text-xs text-neutral-400">
                Organize the dining menu for {restaurantName} into courses (e.g. Starters, Main Course, Desserts, Cocktails).
              </p>
            </div>

            {!isAddingCat ? (
              <button
                onClick={() => setIsAddingCat(true)}
                className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4 text-tangerine-400" />
                <span>Add Category</span>
              </button>
            ) : (
              <form onSubmit={handleCreateCategory} className="flex items-center gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  placeholder="e.g. Chef's Specials"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="bg-neutral-950 border border-neutral-700 text-white text-xs px-3 py-2 rounded-xl outline-none focus:border-tangerine-500"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={isPending || !newCatName.trim()}
                  className="px-3 py-2 bg-tangerine-500 text-black font-bold text-xs rounded-xl hover:bg-tangerine-400 disabled:opacity-50"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddingCat(false)}
                  className="p-2 text-neutral-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>

          {/* Categories & Items Accordion / Cards */}
          {categories.length === 0 ? (
            <div className="py-16 text-center space-y-3 bg-neutral-900/30 border border-neutral-800/80 rounded-3xl">
              <UtensilsCrossed className="w-8 h-8 text-neutral-600 mx-auto" />
              <p className="text-sm font-semibold text-neutral-300">No menu categories yet.</p>
              <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                Click &quot;Add Category&quot; above to create courses like Starters, Mains, and Desserts.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="rounded-3xl bg-neutral-900/60 border border-neutral-800/90 overflow-hidden shadow-xl"
                >
                  {/* Category Header */}
                  <div className="p-4 sm:p-5 bg-neutral-950/60 border-b border-neutral-800 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-tangerine-500" />
                      <h4 className="text-base font-black text-white tracking-tight">{cat.name}</h4>
                      <span className="text-[11px] font-bold text-neutral-400 bg-neutral-900 px-2.5 py-0.5 rounded-full border border-neutral-800">
                        {cat.menuItems.length} items
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openAddItemModal(cat.id)}
                        className="px-3 py-1.5 rounded-xl bg-tangerine-500/10 hover:bg-tangerine-500/20 text-tangerine-400 text-xs font-bold border border-tangerine-500/30 flex items-center gap-1 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Item</span>
                      </button>

                      <button
                        onClick={() => handleDeleteCategory(cat.id)}
                        className="p-1.5 rounded-xl text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Delete Category"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Items Grid */}
                  <div className="p-4 sm:p-5">
                    {cat.menuItems.length === 0 ? (
                      <p className="text-xs text-neutral-500 italic py-4 text-center">
                        No food items in this category yet. Click &quot;+ Add Item&quot; to add delicious dishes!
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {cat.menuItems.map((item) => (
                          <div
                            key={item.id}
                            className="p-4 rounded-2xl bg-neutral-950/70 border border-neutral-800/80 hover:border-neutral-700 transition-all flex gap-3.5 justify-between"
                          >
                            {/* Photo (if any) */}
                            {item.photoUrl && (
                              <div className="relative w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-neutral-900 border border-neutral-800">
                                <Image
                                  src={item.photoUrl}
                                  alt={item.name}
                                  fill
                                  className="object-cover"
                                />
                              </div>
                            )}

                            {/* Details */}
                            <div className="flex-1 space-y-1.5 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <h5 className="text-sm font-black text-white truncate">{item.name}</h5>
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
                                <p className="text-[11px] text-neutral-500 truncate">
                                  <span className="font-semibold text-neutral-400">Ingredients:</span>{" "}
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

                            {/* Actions */}
                            <div className="flex flex-col gap-1 shrink-0 justify-between">
                              <button
                                onClick={() => openEditItemModal(item)}
                                className="p-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
                                title="Edit Item"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteItem(item.id, cat.id)}
                                className="p-1.5 rounded-lg bg-neutral-900 hover:bg-rose-500/10 text-neutral-400 hover:text-rose-400 transition-colors"
                                title="Delete Item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 2: POLICIES, AMENITIES & FAQS
      ───────────────────────────────────────────────────────────── */}
      {activeTab === "policy" && (
        <form onSubmit={handleSavePolicies} className="space-y-6">
          <div className="p-6 rounded-3xl bg-neutral-900/60 border border-neutral-800 space-y-6 shadow-xl">
            <h3 className="text-lg font-black text-white tracking-tight flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-tangerine-400" />
              <span>Restaurant Dining Policies & Amenities</span>
            </h3>

            {/* 1. Parking Policy */}
            <div className="p-4 rounded-2xl bg-neutral-950/70 border border-neutral-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Car className="w-4 h-4 text-sky-400" />
                  <div>
                    <h5 className="text-sm font-bold text-white">Parking Availability</h5>
                    <p className="text-xs text-neutral-400">Do you have on-site or valet parking?</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={hasParking}
                  onChange={(e) => setHasParking(e.target.checked)}
                  className="w-5 h-5 accent-tangerine-500 rounded cursor-pointer"
                />
              </div>
              {hasParking && (
                <input
                  type="text"
                  placeholder="e.g. Free valet parking available, roadside parking slots."
                  value={parkingDetails}
                  onChange={(e) => setParkingDetails(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 text-xs text-white p-2.5 rounded-xl outline-none focus:border-tangerine-500"
                />
              )}
            </div>

            {/* 2. Pet Friendly */}
            <div className="p-4 rounded-2xl bg-neutral-950/70 border border-neutral-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Dog className="w-4 h-4 text-amber-400" />
                  <div>
                    <h5 className="text-sm font-bold text-white">Pet-Friendly Policy</h5>
                    <p className="text-xs text-neutral-400">Are pets allowed in outdoor or indoor zones?</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isPetFriendly}
                  onChange={(e) => setIsPetFriendly(e.target.checked)}
                  className="w-5 h-5 accent-tangerine-500 rounded cursor-pointer"
                />
              </div>
              {isPetFriendly && (
                <input
                  type="text"
                  placeholder="e.g. Pets are welcome in the Patio & Garden seating areas only."
                  value={petPolicyDetails}
                  onChange={(e) => setPetPolicyDetails(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 text-xs text-white p-2.5 rounded-xl outline-none focus:border-tangerine-500"
                />
              )}
            </div>

            {/* 3. Corkage Fee */}
            <div className="p-4 rounded-2xl bg-neutral-950/70 border border-neutral-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Wine className="w-4 h-4 text-rose-400" />
                  <div>
                    <h5 className="text-sm font-bold text-white">Corkage Allowed (BYOB)</h5>
                    <p className="text-xs text-neutral-400">Can guests bring their own wine or spirits?</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={corkageFeeAllowed}
                  onChange={(e) => setCorkageFeeAllowed(e.target.checked)}
                  className="w-5 h-5 accent-tangerine-500 rounded cursor-pointer"
                />
              </div>
              {corkageFeeAllowed && (
                <input
                  type="text"
                  placeholder="e.g. LKR 1,500 corkage fee per bottle of wine."
                  value={corkageFeeDetails}
                  onChange={(e) => setCorkageFeeDetails(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 text-xs text-white p-2.5 rounded-xl outline-none focus:border-tangerine-500"
                />
              )}
            </div>

            {/* 4. Dress Code */}
            <div className="p-4 rounded-2xl bg-neutral-950/70 border border-neutral-800 space-y-2">
              <div className="flex items-center gap-2.5">
                <Shirt className="w-4 h-4 text-emerald-400" />
                <h5 className="text-sm font-bold text-white">Dress Code</h5>
              </div>
              <select
                value={dressCode}
                onChange={(e) => setDressCode(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-700 text-xs text-white p-2.5 rounded-xl outline-none focus:border-tangerine-500"
              >
                <option value="Casual">Casual (Everyday wear, shorts permitted)</option>
                <option value="Smart Casual">Smart Casual (Collared shirts, no flip-flops)</option>
                <option value="Formal">Formal / Elegant Attire</option>
              </select>
            </div>

            {/* 5. FAQs Section */}
            <div className="p-4 rounded-2xl bg-neutral-950/70 border border-neutral-800 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <HelpCircle className="w-4 h-4 text-purple-400" />
                  <div>
                    <h5 className="text-sm font-bold text-white">Frequently Asked Questions (FAQs)</h5>
                    <p className="text-xs text-neutral-400">Help guests know important details in advance.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddFaq}
                  className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5 text-tangerine-400" />
                  <span>Add Question</span>
                </button>
              </div>

              {faqs.map((faq, idx) => (
                <div key={idx} className="p-3 bg-neutral-900 rounded-xl border border-neutral-800 space-y-2 relative">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-neutral-400">Q & A #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFaq(idx)}
                      className="text-neutral-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Question (e.g. Do you accept walk-ins?)"
                    value={faq.q}
                    onChange={(e) => handleFaqChange(idx, "q", e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-700 text-xs text-white p-2 rounded-lg outline-none focus:border-tangerine-500"
                  />
                  <input
                    type="text"
                    placeholder="Answer (e.g. Yes, but reservations are recommended for dinner.)"
                    value={faq.a}
                    onChange={(e) => handleFaqChange(idx, "a", e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-700 text-xs text-white p-2 rounded-lg outline-none focus:border-tangerine-500"
                  />
                </div>
              ))}
            </div>

            {/* Save Button */}
            <button
              type="submit"
              disabled={isPending}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-sm font-black flex items-center justify-center gap-2 transition-all shadow-lg shadow-tangerine-500/20 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isPending ? "Saving Policies..." : "Save Policies & FAQs"}</span>
            </button>
          </div>
        </form>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL: ADD / EDIT MENU ITEM (WITH INGREDIENTS & ALLERGENS)
      ───────────────────────────────────────────────────────────── */}
      {itemModalOpen && editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <h4 className="text-base font-black text-white tracking-tight flex items-center gap-2">
                <UtensilsCrossed className="w-4 h-4 text-tangerine-400" />
                <span>{editingItem.id ? "Edit Food Item" : "Add Food Item"}</span>
              </h4>
              <button
                onClick={() => setItemModalOpen(false)}
                className="text-neutral-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-4 text-xs">
              {/* Item Name */}
              <div className="space-y-1">
                <label className="font-bold text-neutral-300">Item Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Woodfired Truffle Pizza"
                  value={editingItem.name || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-700 text-white p-2.5 rounded-xl outline-none focus:border-tangerine-500"
                />
              </div>

              {/* Price & Category */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-neutral-300">Price (LKR) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="2500"
                    value={editingItem.price || ""}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, price: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full bg-neutral-950 border border-neutral-700 text-white p-2.5 rounded-xl outline-none focus:border-tangerine-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-neutral-300">Category *</label>
                  <select
                    value={editingItem.menuCategoryId}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, menuCategoryId: e.target.value })
                    }
                    className="w-full bg-neutral-950 border border-neutral-700 text-white p-2.5 rounded-xl outline-none focus:border-tangerine-500"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="font-bold text-neutral-300">Description</label>
                <textarea
                  rows={2}
                  placeholder="Short description of taste and presentation..."
                  value={editingItem.description || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-700 text-white p-2.5 rounded-xl outline-none focus:border-tangerine-500"
                />
              </div>

              {/* Ingredients */}
              <div className="space-y-1">
                <label className="font-bold text-neutral-300 flex items-center justify-between">
                  <span>Ingredients (අඩංගු ද්‍රව්‍ය)</span>
                  <span className="text-[10px] text-neutral-500 font-normal">Comma-separated</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Fresh tomatoes, Mozzarella, Truffle oil, Basil"
                  value={editingItem.ingredients || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, ingredients: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-700 text-white p-2.5 rounded-xl outline-none focus:border-tangerine-500"
                />
              </div>

              {/* Photo URL */}
              <div className="space-y-1">
                <label className="font-bold text-neutral-300">Photo URL (Optional)</label>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/..."
                  value={editingItem.photoUrl || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, photoUrl: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-700 text-white p-2.5 rounded-xl outline-none focus:border-tangerine-500"
                />
              </div>

              {/* Dietary Flags & Allergen Checkboxes */}
              <div className="space-y-2 pt-2 border-t border-neutral-800">
                <span className="font-bold text-neutral-300 block">Dietary & Allergens</span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  <label className="flex items-center gap-2 p-2 rounded-lg bg-neutral-950 border border-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingItem.isVegetarian || false}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, isVegetarian: e.target.checked })
                      }
                      className="accent-tangerine-500"
                    />
                    <span>🌱 Vegetarian</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded-lg bg-neutral-950 border border-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingItem.isVegan || false}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, isVegan: e.target.checked })
                      }
                      className="accent-tangerine-500"
                    />
                    <span>🌿 Vegan</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded-lg bg-neutral-950 border border-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingItem.isHalal || false}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, isHalal: e.target.checked })
                      }
                      className="accent-tangerine-500"
                    />
                    <span>🥩 Halal</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded-lg bg-neutral-950 border border-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingItem.isGlutenFree || false}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, isGlutenFree: e.target.checked })
                      }
                      className="accent-tangerine-500"
                    />
                    <span>🌾 Gluten-Free</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded-lg bg-neutral-950 border border-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingItem.isDairyFree || false}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, isDairyFree: e.target.checked })
                      }
                      className="accent-tangerine-500"
                    />
                    <span>🥛 Dairy-Free</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded-lg bg-neutral-950 border border-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingItem.isPeanutFree !== false}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, isPeanutFree: e.target.checked })
                      }
                      className="accent-tangerine-500"
                    />
                    <span>🚫🥜 Peanut-Free</span>
                  </label>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-5 py-2 rounded-xl bg-tangerine-500 hover:bg-tangerine-400 text-black font-black disabled:opacity-50"
                >
                  {isPending ? "Saving..." : "Save Food Item"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
