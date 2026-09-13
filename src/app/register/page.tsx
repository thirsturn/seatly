import NavBar from "@/components/ui/NavBar";
import AuthModal from "@/components/auth/AuthModal";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; redirect?: string }>;
}) {
  const { role, redirect } = await searchParams;

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100">
      <NavBar />
      <main className="flex-1 flex items-center justify-center p-4">
        <AuthModal
          defaultTab="signup"
          initialRole={role === "host" ? "HOST" : "GUEST"}
          redirectUrl={redirect || (role === "host" ? "/host/onboarding" : "/")}
        />
      </main>
    </div>
  );
}
