"use client";

import { Suspense, useState, useTransition } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import NavBar from "@/components/ui/NavBar";
import { resetPassword } from "@/app/actions/auth";
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  KeyRound,
} from "lucide-react";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string>("");
  const [isPending, startTransition] = useTransition();

  // If no token was provided in the URL
  if (!token) {
    return (
      <div className="relative w-full max-w-md rounded-3xl bg-neutral-950 border border-neutral-800 p-6 sm:p-8 shadow-2xl shadow-black/90 space-y-6 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-white tracking-tight">Invalid Reset Link</h2>
          <p className="text-xs text-neutral-400 leading-relaxed">
            This password reset link is missing a security token or has already expired.
            Please request a new reset link from the sign-in page.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-white text-xs font-semibold transition-colors"
        >
          <span>Go to Sign In</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  // If password was successfully reset
  if (isSuccess) {
    return (
      <div className="relative w-full max-w-md rounded-3xl bg-neutral-950 border border-neutral-800 p-6 sm:p-8 shadow-2xl shadow-black/90 space-y-6 text-center animate-in fade-in duration-300">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mx-auto">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black tracking-tight text-white">Password Updated!</h2>
          <p className="text-xs text-neutral-400 leading-relaxed">
            {successMsg || "Your password has been successfully reset. You can now sign in with your new password."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => router.push("/login")}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-xs font-black tracking-wide shadow-lg shadow-tangerine-500/20 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
        >
          <span>Sign In to Seatly</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match. Please verify and try again.");
      return;
    }

    startTransition(async () => {
      const res = await resetPassword(token, password);
      if (!res.success) {
        setErrorMsg(res.error || "Failed to reset password. The link may have expired.");
        return;
      }

      setSuccessMsg(res.message || "Password updated successfully! You can now sign in.");
      setIsSuccess(true);
    });
  };

  return (
    <div className="relative w-full max-w-md rounded-3xl bg-neutral-950 border border-neutral-800 p-6 sm:p-8 shadow-2xl shadow-black/90 space-y-6">
      {/* Brand Header */}
      <div className="text-center space-y-1.5 pt-1">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tangerine-500/10 border border-tangerine-500/20 text-tangerine-400 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Seatly Security</span>
        </div>
        <h2 className="text-2xl font-black tracking-tight text-white flex items-center justify-center gap-2">
          <KeyRound className="w-5 h-5 text-tangerine-400" />
          <span>Reset Password</span>
        </h2>
        <p className="text-xs text-neutral-400">
          Enter your new password below to regain access to your account.
        </p>
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Password Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* New Password */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-neutral-300">New Password</label>
            {password.length > 0 && password.length < 6 && (
              <span className="text-[10px] text-amber-400 font-medium">Min 6 characters required</span>
            )}
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-tangerine-500 transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300 transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Confirm New Password */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-neutral-300">Confirm New Password</label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
            <input
              type={showConfirmPassword ? "text" : "password"}
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className={`w-full pl-10 pr-10 py-2.5 rounded-xl bg-neutral-900 border text-white text-xs placeholder-neutral-500 focus:outline-none transition-colors ${
                confirmPassword.length > 0
                  ? password === confirmPassword
                    ? "border-emerald-500/60 focus:border-emerald-500"
                    : "border-rose-500/60 focus:border-rose-500"
                  : "border-neutral-800 focus:border-tangerine-500"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300 transition-colors"
            >
              {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {/* Dynamic matching feedback */}
          {confirmPassword.length > 0 && (
            <div className="flex items-center gap-1.5 pt-0.5 text-[11px]">
              {password === confirmPassword ? (
                <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Passwords match
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" /> Passwords do not match
                </span>
              )}
            </div>
          )}
        </div>

        {/* Submit button */}
        <button
          type="submit"
          disabled={isPending}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-xs font-black tracking-wide shadow-lg shadow-tangerine-500/20 active:scale-[0.99] transition-all disabled:opacity-50"
        >
          {isPending ? "Updating Password..." : "Set New Password"}
        </button>

        {/* Return to login link */}
        <div className="text-center pt-2">
          <Link
            href="/login"
            className="text-xs font-medium text-neutral-400 hover:text-white transition-colors"
          >
            Remember your password? Sign In
          </Link>
        </div>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100">
      <NavBar />
      <main className="flex-1 flex items-center justify-center p-4">
        <Suspense
          fallback={
            <div className="flex items-center gap-2 text-neutral-400 text-xs">
              <div className="w-4 h-4 border-2 border-tangerine-500 border-t-transparent rounded-full animate-spin" />
              <span>Loading reset form...</span>
            </div>
          }
        >
          <ResetPasswordContent />
        </Suspense>
      </main>
    </div>
  );
}
