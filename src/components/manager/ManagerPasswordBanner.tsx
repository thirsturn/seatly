"use client";

import { useState, useTransition } from "react";
import { updateManagerPassword } from "@/app/actions/host-operations";
import { KeyRound, CheckCircle2, AlertCircle, X, ShieldAlert } from "lucide-react";

interface ManagerPasswordBannerProps {
  initialMustChange: boolean;
}

export default function ManagerPasswordBanner({
  initialMustChange,
}: ManagerPasswordBannerProps) {
  const [isOpen, setIsOpen] = useState(initialMustChange);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!isOpen && !initialMustChange) {
    return null;
  }

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    startTransition(async () => {
      const res = await updateManagerPassword(newPassword);
      if (res.success) {
        setSuccessMsg("Password updated successfully! Your account is now secure.");
        setTimeout(() => {
          setIsOpen(false);
        }, 2000);
      } else {
        setErrorMsg(res.error || "Failed to update password.");
      }
    });
  };

  return (
    <div className="rounded-2xl bg-gradient-to-r from-amber-500/10 via-tangerine-500/10 to-transparent border border-amber-500/30 p-4 sm:p-5 relative shadow-xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex-shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-white">
                Update Your Temporary Password
              </h4>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                Action Required
              </span>
            </div>
            <p className="text-xs text-neutral-300">
              You are currently using a temporary password assigned by your host. Please set a permanent password.
            </p>
          </div>
        </div>

        {!successMsg && (
          <form onSubmit={handleUpdate} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="password"
              required
              placeholder="New password (min 6)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-neutral-900 border border-neutral-700 text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-tangerine-500"
            />
            <input
              type="password"
              required
              placeholder="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-neutral-900 border border-neutral-700 text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-tangerine-500"
            />
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 rounded-xl bg-tangerine-500 hover:bg-tangerine-400 text-black text-xs font-black transition-all shadow-md shadow-tangerine-500/20 disabled:opacity-50 whitespace-nowrap"
            >
              {isPending ? "Saving..." : "Update Password"}
            </button>
          </form>
        )}
      </div>

      {errorMsg && (
        <div className="mt-3 text-xs text-rose-400 flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="mt-3 text-xs text-emerald-400 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          <span>{successMsg}</span>
        </div>
      )}
    </div>
  );
}
