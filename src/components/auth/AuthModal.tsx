"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { loginUser, registerUser, requestPasswordReset } from "@/app/actions/auth";
import {
  X,
  Lock,
  Mail,
  User,
  Phone,
  Store,
  Compass,
  AlertCircle,
  Eye,
  EyeOff,
  CheckCircle2,
  Sparkles,
  ArrowLeft,
} from "lucide-react";

interface AuthModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  defaultTab?: "signin" | "signup" | "forgot";
  initialRole?: "GUEST" | "HOST";
  redirectUrl?: string;
  onSuccess?: () => void;
}

export default function AuthModal({
  isOpen = true,
  onClose,
  defaultTab = "signin",
  initialRole = "GUEST",
  redirectUrl,
  onSuccess,
}: AuthModalProps) {
  const router = useRouter();
  const isModal = Boolean(onClose);
  const [tab, setTab] = useState<"signin" | "signup" | "forgot">(defaultTab);
  const [role, setRole] = useState<"GUEST" | "HOST">(initialRole);

  // Form states
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Sign in identifier state (email or phone)
  const [signInIdentifier, setSignInIdentifier] = useState("");
  const [signInTouched, setSignInTouched] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  // Forgot password email state
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotEmailTouched, setForgotEmailTouched] = useState(false);
  const [forgotEmailError, setForgotEmailError] = useState<string | null>(null);

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Mobile number validation helpers
  const validateMobileNumber = (val: string, required: boolean = false): string | null => {
    const trimmed = val.trim();
    if (!trimmed) {
      return required ? "Mobile number is required." : null;
    }
    const digitsOnly = trimmed.replace(/\D/g, "");
    if (digitsOnly.length < 7) {
      return "Mobile number is too short (must have at least 7 digits).";
    }
    if (digitsOnly.length > 15) {
      return "Mobile number is too long (maximum 15 digits).";
    }
    if (!/^\+?[0-9\s().-]{7,25}$/.test(trimmed)) {
      return "Invalid mobile format. Only numbers and +, -, () are allowed.";
    }
    return null;
  };

  const isMobileIdentifier = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return false;
    return /^[+\d\s().-]+$/.test(trimmed) && !trimmed.includes("@");
  };

  const validateSignInIdentifier = (val: string): string | null => {
    const trimmed = val.trim();
    if (!trimmed) return "Please enter your email or mobile number.";
    if (isMobileIdentifier(trimmed)) {
      return validateMobileNumber(trimmed, true);
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      return "Please enter a valid email address or mobile number.";
    }
    return null;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Strip characters that are not digits or phone symbols immediately
    const sanitized = e.target.value.replace(/[^\d+\s().-]/g, "");
    setPhone(sanitized);
    if (phoneTouched) {
      setPhoneError(validateMobileNumber(sanitized, false));
    }
  };

  const handleSignInIdentifierChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSignInIdentifier(val);
    if (signInTouched) {
      setSignInError(validateSignInIdentifier(val));
    }
  };

  if (!isOpen) return null;

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSignInTouched(true);

    const idErr = validateSignInIdentifier(signInIdentifier);
    setSignInError(idErr);
    if (idErr) {
      setErrorMsg(idErr);
      return;
    }

    startTransition(async () => {
      const res = await loginUser({ emailOrPhone: signInIdentifier, password });
      if (!res.success) {
        setErrorMsg(res.error || "Login failed");
        return;
      }

      setSuccessMsg("Signed in successfully!");
      setTimeout(() => {
        if (onClose) onClose();
        if (onSuccess) onSuccess();
        const target = redirectUrl || res.redirectUrl || "/";
        router.push(target);
        router.refresh();
      }, 500);
    });
  };

  const handleSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setPhoneTouched(true);

    const pErr = validateMobileNumber(phone, false);
    setPhoneError(pErr);
    if (pErr) {
      setErrorMsg(pErr);
      return;
    }

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match. Please verify and try again.");
      return;
    }

    startTransition(async () => {
      const res = await registerUser({
        name,
        email,
        phone,
        password,
        confirmPassword,
        role,
      });

      if (!res.success) {
        setErrorMsg(res.error || "Registration failed");
        return;
      }

      setSuccessMsg("Account created successfully!");
      setTimeout(() => {
        if (onClose) onClose();
        if (onSuccess) onSuccess();
        const target = redirectUrl || res.redirectUrl || "/";
        router.push(target);
        router.refresh();
      }, 600);
    });
  };

  const handleForgotPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setForgotEmailTouched(true);

    const trimmed = forgotEmail.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmed || !emailRegex.test(trimmed)) {
      const err = "Please enter a valid email address.";
      setForgotEmailError(err);
      setErrorMsg(err);
      return;
    }
    setForgotEmailError(null);

    startTransition(async () => {
      const res = await requestPasswordReset(trimmed);
      if (!res.success) {
        setErrorMsg(res.error || "Failed to send reset link.");
      } else {
        setSuccessMsg(res.message || "If this email is registered, a reset link has been sent.");
      }
    });
  };

  const cardContent = (
    <div className="relative w-full max-w-md rounded-3xl bg-neutral-950 border border-neutral-800 p-6 sm:p-8 shadow-2xl shadow-black/90 space-y-6">
      
      {/* Close Button (only when used as modal) */}
      {onClose && (
        <button
          onClick={onClose}
          type="button"
          aria-label="Close auth dialog"
          className="absolute top-5 right-5 p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      )}

        {/* Brand Header */}
        <div className="text-center space-y-1.5 pt-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tangerine-500/10 border border-tangerine-500/20 text-tangerine-400 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Seatly Access</span>
          </div>
          <h2 className="text-2xl font-black tracking-tight text-white">
            {tab === "signin"
              ? "Welcome Back"
              : tab === "signup"
              ? "Join Seatly"
              : "Reset Password"}
          </h2>
          <p className="text-xs text-neutral-400">
            {tab === "signin"
              ? "Sign in to access your table passes, floorboard, or admin panel."
              : tab === "signup"
              ? "Create an account to book verified tables or manage your dining floor."
              : "Enter your account email to receive a password reset link."}
          </p>
        </div>

        {/* Tab Switcher / Back Navigation */}
        {tab !== "forgot" ? (
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-neutral-900 border border-neutral-800 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setTab("signin");
                setErrorMsg(null);
                setSuccessMsg(null);
                setSignInError(null);
                setSignInTouched(false);
              }}
              className={`py-2 rounded-xl transition-all ${
                tab === "signin"
                  ? "bg-neutral-800 text-white shadow-sm"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("signup");
                setErrorMsg(null);
                setSuccessMsg(null);
                setPhoneError(null);
                setPhoneTouched(false);
              }}
              className={`py-2 rounded-xl transition-all ${
                tab === "signup"
                  ? "bg-neutral-800 text-white shadow-sm"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Create Account
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setTab("signin");
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Sign In</span>
          </button>
        )}

        {/* Alerts */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* 1. SIGN IN FORM */}
        {tab === "signin" && (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-neutral-300">
                  Email or Mobile Number
                </label>
                {signInTouched && !signInError && signInIdentifier.trim().length > 0 && (
                  <span className="text-[10px] text-emerald-400 font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Valid
                  </span>
                )}
              </div>
              <div className="relative">
                {isMobileIdentifier(signInIdentifier) ? (
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-tangerine-400 transition-colors" />
                ) : (
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500 transition-colors" />
                )}
                <input
                  type="text"
                  required
                  value={signInIdentifier}
                  onChange={handleSignInIdentifierChange}
                  onBlur={() => {
                    setSignInTouched(true);
                    setSignInError(validateSignInIdentifier(signInIdentifier));
                  }}
                  placeholder="alex@example.com or +1 (555) 000-0000"
                  className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-neutral-900 border text-white text-xs placeholder-neutral-500 focus:outline-none transition-colors ${
                    signInTouched && signInError
                      ? "border-rose-500/80 focus:border-rose-500 bg-rose-950/20 text-rose-100"
                      : "border-neutral-800 focus:border-tangerine-500"
                  }`}
                  aria-invalid={!!(signInTouched && signInError)}
                />
              </div>
              {signInTouched && signInError && (
                <p className="text-[11px] text-rose-400 flex items-center gap-1 font-medium mt-1">
                  <AlertCircle className="w-3 h-3 flex-shrink-0" />
                  {signInError}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-neutral-300">Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setTab("forgot");
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    if (signInIdentifier.includes("@")) {
                      setForgotEmail(signInIdentifier.trim());
                    }
                  }}
                  className="text-[11px] font-medium text-tangerine-400 hover:text-tangerine-300 hover:underline transition-colors"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-tangerine-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-xs font-black tracking-wide shadow-lg shadow-tangerine-500/20 active:scale-[0.99] transition-all disabled:opacity-50"
            >
              {isPending ? "Authenticating..." : "Sign In to Seatly"}
            </button>
          </form>
        )}

        {/* 3. FORGOT PASSWORD FORM */}
        {tab === "forgot" && (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-300">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => {
                    setForgotEmail(e.target.value);
                    if (forgotEmailTouched) {
                      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                      setForgotEmailError(
                        !emailRegex.test(e.target.value.trim())
                          ? "Please enter a valid email address."
                          : null
                      );
                    }
                  }}
                  placeholder="alex@example.com"
                  className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-neutral-900 border text-white text-xs placeholder-neutral-500 focus:outline-none transition-colors ${
                    forgotEmailTouched && forgotEmailError
                      ? "border-rose-500/80 focus:border-rose-500 bg-rose-950/20 text-rose-100"
                      : "border-neutral-800 focus:border-tangerine-500"
                  }`}
                  aria-invalid={!!(forgotEmailTouched && forgotEmailError)}
                />
              </div>
              {forgotEmailTouched && forgotEmailError && (
                <p className="text-[11px] text-rose-400 flex items-center gap-1 font-medium mt-1">
                  <AlertCircle className="w-3 h-3 flex-shrink-0" />
                  {forgotEmailError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-xs font-black tracking-wide shadow-lg shadow-tangerine-500/20 active:scale-[0.99] transition-all disabled:opacity-50"
            >
              {isPending ? "Sending Reset Link..." : "Send Reset Link"}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setTab("signin");
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>
            </div>
          </form>
        )}

        {/* 2. SIGN UP FORM */}
        {tab === "signup" && (
          <form onSubmit={handleSignUp} className="space-y-4">
            {/* Role Card Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-300">I am joining as</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRole("GUEST")}
                  className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                    role === "GUEST"
                      ? "bg-blue-500/10 border-blue-500 text-white shadow-md shadow-blue-500/10"
                      : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white"
                  }`}
                >
                  <Compass className="w-4 h-4 text-blue-400 mb-1" />
                  <div>
                    <div className="text-xs font-bold">Diner / Guest</div>
                    <div className="text-[10px] text-neutral-500">Book dining tables</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRole("HOST")}
                  className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                    role === "HOST"
                      ? "bg-tangerine-500/10 border-tangerine-500 text-white shadow-md shadow-tangerine-500/10"
                      : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white"
                  }`}
                >
                  <Store className="w-4 h-4 text-tangerine-400 mb-1" />
                  <div>
                    <div className="text-xs font-bold">Restaurant Host</div>
                    <div className="text-[10px] text-neutral-500">Manage floor & seats</div>
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-300">Full Name</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-tangerine-500 transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-300">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-tangerine-500 transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-neutral-300">
                  Mobile Number (Optional)
                </label>
                {phoneTouched && !phoneError && phone.trim().length >= 7 && (
                  <span className="text-[10px] text-emerald-400 font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Valid
                  </span>
                )}
              </div>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={25}
                  value={phone}
                  onChange={handlePhoneChange}
                  onBlur={() => {
                    setPhoneTouched(true);
                    setPhoneError(validateMobileNumber(phone, false));
                  }}
                  placeholder="+1 (206) 555-0199"
                  className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-neutral-900 border text-white text-xs placeholder-neutral-500 focus:outline-none transition-colors ${
                    phoneTouched && phoneError
                      ? "border-rose-500/80 focus:border-rose-500 bg-rose-950/20 text-rose-100"
                      : "border-neutral-800 focus:border-tangerine-500"
                  }`}
                  aria-invalid={!!(phoneTouched && phoneError)}
                />
              </div>
              {phoneTouched && phoneError && (
                <p className="text-[11px] text-rose-400 flex items-center gap-1 font-medium mt-1">
                  <AlertCircle className="w-3 h-3 flex-shrink-0" />
                  {phoneError}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-neutral-300">Password</label>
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

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-300">Confirm Password</label>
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
              {/* Dynamic feedback indicator */}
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

            <button
              type="submit"
              disabled={isPending}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-xs font-black tracking-wide shadow-lg shadow-tangerine-500/20 active:scale-[0.99] transition-all disabled:opacity-50"
            >
              {isPending
                ? "Creating Account..."
                : role === "HOST"
                ? "Create Host Account & Setup Venue"
                : "Create Diner Account"}
            </button>
          </form>
        )}
      </div>
  );

  if (!isModal) {
    return cardContent;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      {cardContent}
    </div>
  );
}
