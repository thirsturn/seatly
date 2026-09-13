import NavBar from "@/components/ui/NavBar";
import AuthModal from "@/components/auth/AuthModal";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string; error?: string }>;
}) {
  const { redirect, error } = await searchParams;

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100">
      <NavBar />
      <main className="flex-1 flex items-center justify-center p-4">
        <AuthModal
          defaultTab="signin"
          redirectUrl={redirect || "/"}
        />
        {error === "host_only" && (
          <div className="sr-only">Host account required to access this area.</div>
        )}
      </main>
    </div>
  );
}
