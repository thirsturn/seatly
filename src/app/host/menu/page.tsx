import prisma from "@/lib/prisma";
import NavBar from "@/components/ui/NavBar";
import HostMenuPolicyManager, { CategoryWithItems, PolicyData } from "@/components/host/HostMenuPolicyManager";
import VenueSwitcher from "@/components/host/VenueSwitcher";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { UtensilsCrossed, ShieldCheck, PlusCircle, ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

interface HostMenuPageProps {
  searchParams: Promise<{
    restaurantId?: string;
  }>;
}

export default async function HostMenuPage({ searchParams }: HostMenuPageProps) {
  const { restaurantId } = (await searchParams) || {};
  const session = await getSession();

  // 1. Enforce Authentication (Host or Admin only)
  if (!session || (session.role !== "HOST" && session.role !== "ADMIN") || session.status === "SUSPENDED") {
    redirect("/login?redirect=/host/menu&error=host_only");
  }

  const isAdmin = session.role === "ADMIN";

  // 2. Fetch all restaurants owned by this host (for switcher)
  const allVenues = await prisma.restaurant.findMany({
    where: isAdmin ? {} : { ownerId: session.id },
    select: {
      id: true,
      name: true,
      city: true,
    },
    orderBy: { createdAt: "desc" },
  });

  if (allVenues.length === 0) {
    return (
      <div className="min-h-screen flex flex-col bg-black text-neutral-100">
        <NavBar />
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-20 text-center space-y-4">
          <UtensilsCrossed className="w-12 h-12 text-neutral-600 mx-auto" />
          <h2 className="text-xl font-bold text-white">No Restaurants Registered</h2>
          <p className="text-xs text-neutral-400 max-w-md mx-auto">
            You must register a dining venue before setting up menus and restaurant policies.
          </p>
          <Link
            href="/host/onboarding"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-tangerine-500 text-black font-bold text-xs hover:bg-tangerine-400"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Register Venue</span>
          </Link>
        </main>
      </div>
    );
  }

  // 3. Find target restaurant
  const currentRestaurant =
    allVenues.find((v) => v.id === restaurantId) || allVenues[0];

  // 4. Fetch menu categories, items and policies for this restaurant
  const [categories, policy] = await Promise.all([
    prisma.menuCategory.findMany({
      where: { restaurantId: currentRestaurant.id },
      include: {
        menuItems: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.restaurantPolicy.findUnique({
      where: { restaurantId: currentRestaurant.id },
    }),
  ]);

  let parsedFaqs: { q: string; a: string }[] = [];
  try {
    parsedFaqs = policy?.faqs ? JSON.parse(policy.faqs) : [];
  } catch {
    parsedFaqs = [];
  }

  const initialPolicyData: PolicyData | null = policy
    ? {
        hasParking: policy.hasParking,
        parkingDetails: policy.parkingDetails,
        isPetFriendly: policy.isPetFriendly,
        petPolicyDetails: policy.petPolicyDetails,
        corkageFeeAllowed: policy.corkageFeeAllowed,
        corkageFeeDetails: policy.corkageFeeDetails,
        dressCode: policy.dressCode,
        faqs: parsedFaqs,
      }
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
      <NavBar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Top Header & Breadcrumb */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              href="/host/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-400 hover:text-white transition-colors mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Dashboard</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
              <UtensilsCrossed className="w-7 h-7 text-tangerine-400" />
              <span>Menu & Dining Policies</span>
            </h1>
            <p className="text-xs text-neutral-400">
              Manage your food courses, dietary allergens, parking, pet policies, and FAQs.
            </p>
          </div>

          {/* Venue Switcher */}
          <div className="w-full sm:w-auto">
            <VenueSwitcher
              currentRestaurantId={currentRestaurant.id}
              currentRestaurantName={currentRestaurant.name}
              currentRestaurantCity={currentRestaurant.city}
              venues={allVenues}
              isAdmin={isAdmin}
              basePath="/host/menu"
            />
          </div>
        </div>

        {/* Manager Component */}
        <HostMenuPolicyManager
          restaurantId={currentRestaurant.id}
          restaurantName={currentRestaurant.name}
          initialCategories={categories as CategoryWithItems[]}
          initialPolicy={initialPolicyData}
        />
      </main>
    </div>
  );
}
